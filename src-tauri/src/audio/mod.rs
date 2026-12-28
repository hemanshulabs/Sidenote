mod capture;
mod intent;
mod microphone;
mod sources;
mod speech;
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};
use std::{
    process::Child,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread::{self, JoinHandle},
    time::{Duration, Instant},
};
use tauri::{Manager, State};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Source {
    kind: String,
    pid: u32,
    // A PID alone can be reused after a client closes.
    stamp: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Status {
    phase: &'static str,
    level: u8,
    speech: bool,
    question: Option<String>,
    source: Option<Source>,
    error: Option<&'static str>,
}

impl Status {
    fn new(phase: &'static str, source: Option<Source>) -> Self {
        Self {
            phase,
            level: 0,
            speech: false,
            question: None,
            source,
            error: None,
        }
    }
}

struct Signal {
    cancel: AtomicBool,
    heartbeat: Mutex<Instant>,
    status: Mutex<Status>,
}

impl Signal {
    fn permitted(&self) -> Result<bool, &'static str> {
        if self.cancel.load(Ordering::Acquire) {
            return Ok(false);
        }
        if self.heartbeat.lock().unwrap().elapsed() > Duration::from_secs(5) {
            return Err("disconnected");
        }
        Ok(true)
    }

    fn live(&self) {
        self.status.lock().unwrap().phase = "live";
    }
    fn level(&self, level: u8) {
        self.status.lock().unwrap().level = level;
    }
}

struct Worker {
    signal: Arc<Signal>,
    thread: Option<JoinHandle<()>>,
}

impl Worker {
    fn start(target: sources::Target) -> Result<Self, &'static str> {
        Self::launch(target.source.clone(), Some(target))
    }

    fn launch(source: Source, target: Option<sources::Target>) -> Result<Self, &'static str> {
        let signal = Arc::new(Signal {
            cancel: AtomicBool::new(false),
            heartbeat: Mutex::new(Instant::now()),
            status: Mutex::new(Status::new("starting", Some(source.clone()))),
        });
        let state = signal.clone();
        let thread = thread::Builder::new()
            .name("meeting-audio".into())
            .spawn(move || {
                if let Err(code) = capture::run(target, source, &state) {
                    let mut status = state.status.lock().unwrap();
                    status.question = None;
                    status.phase = "error";
                    status.error = Some(code);
                    status.level = 0;
                }
            })
            .map_err(|_| "unavailable")?;
        Ok(Self {
            signal,
            thread: Some(thread),
        })
    }

    fn snapshot(&self) -> Status {
        *self.signal.heartbeat.lock().unwrap() = Instant::now();
        let mut status = self.signal.status.lock().unwrap().clone();
        if self.thread.as_ref().is_some_and(|t| t.is_finished()) && status.phase != "error" {
            status.phase = "error";
            status.level = 0;
            status.error = Some("stream_lost");
        }
        status
    }
}

impl Drop for Worker {
    fn drop(&mut self) {
        self.signal.cancel.store(true, Ordering::Release);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

#[derive(Default)]
struct Engine {
    meet: Option<Child>,
    worker: Option<Worker>,
    paused: Option<Source>,
}

impl Engine {
    fn status(&self) -> Status {
        if let Some(worker) = &self.worker {
            return worker.snapshot();
        }
        if let Some(source) = &self.paused {
            return Status::new("paused", Some(source.clone()));
        }
        Status::new("idle", None)
    }

    fn stop(&mut self) {
        self.worker = None;
        self.paused = None;
    }

    fn change(
        &mut self,
        action: &str,
        source: Option<Source>,
        consent: bool,
    ) -> Result<Status, &'static str> {
        match action {
            "stop" => self.stop(),
            "pause" => {
                let status = self.status();
                if status.phase != "live" {
                    return Err("not_live");
                }
                self.worker = None;
                self.paused = status.source;
            }
            "start" | "test_mic" | "resume" => {
                if !consent {
                    return Err("permission");
                }
                if self.worker.is_some() {
                    return Err("busy");
                }
                let selected = if action == "resume" {
                    self.paused.clone().ok_or("source_lost")?
                } else {
                    if self.paused.is_some() {
                        return Err("busy");
                    }
                    source.ok_or("source_lost")?
                };
                if action == "test_mic" || (action == "resume" && selected.kind == "microphone") {
                    if selected.kind != "microphone"
                        || selected.pid != 0
                        || selected.stamp.len() != 64
                    {
                        return Err("source_lost");
                    }
                    if crate::models::runtime(true).is_none() {
                        return Err("speech_missing");
                    }
                    self.worker = Some(Worker::launch(selected, None)?);
                    self.paused = None;
                    return Ok(self.status());
                }
                // Resolve again inside Rust. The frontend cannot select arbitrary processes.
                let target = sources::targets(self.meet.as_mut())
                    .into_iter()
                    .find(|item| item.source == selected)
                    .ok_or("source_lost")?;
                self.worker = Some(Worker::start(target)?);
                self.paused = None;
            }
            _ => return Err("invalid_action"),
        }
        Ok(self.status())
    }
}

#[derive(Default)]
pub struct Audio(Mutex<Engine>);

impl Audio {
    pub fn idle(&self) -> bool {
        self.0
            .lock()
            .is_ok_and(|e| e.worker.is_none() && e.paused.is_none())
    }
    pub fn stop(&self) {
        if let Ok(mut engine) = self.0.lock() {
            engine.stop();
        }
    }
}

#[tauri::command]
pub async fn test_microphones() -> Result<Vec<(Source, String)>, &'static str> {
    thread::spawn(microphone::list)
        .join()
        .map_err(|_| "unavailable")?
}

#[tauri::command]
pub fn audio_sources(state: State<'_, Audio>) -> Vec<Source> {
    sources::targets(state.0.lock().unwrap().meet.as_mut())
        .into_iter()
        .map(|target| target.source)
        .collect()
}

#[tauri::command]
pub fn open_meet(app: tauri::AppHandle, state: State<'_, Audio>) -> Result<u32, &'static str> {
    let mut engine = state.0.lock().unwrap();
    if let Some(child) = &mut engine.meet {
        if matches!(child.try_wait(), Ok(None)) {
            return Ok(child.id());
        }
    }
    let folder = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "launch_failed")?
        .join("MeetChrome");
    let chrome = sources::launch_meet(&folder)?;
    let pid = chrome.id();
    engine.meet = Some(chrome);
    Ok(pid)
}

#[tauri::command]
pub fn audio_status(state: State<'_, Audio>) -> Status {
    state.0.lock().unwrap().status()
}

#[tauri::command]
pub async fn audio_control(
    state: State<'_, Audio>,
    action: String,
    source: Option<Source>,
    consent: bool,
) -> Result<Status, &'static str> {
    state.0.lock().unwrap().change(&action, source, consent)
}
