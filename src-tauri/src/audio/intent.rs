//! One local classifier per selected audio stream. No content leaves the pipe.
use super::Signal;
use std::{
    io::{BufRead, BufReader, Write},
    os::windows::process::CommandExt,
    process::{Child, Command, Stdio},
    sync::mpsc::{sync_channel, Receiver, RecvTimeoutError},
    thread,
    time::{Duration, Instant},
};

pub(super) struct Intent {
    child: Child,
    replies: Receiver<String>,
    previous: String,
    ready: bool,
}

impl Intent {
    pub(super) fn start() -> Option<Self> {
        let folder = if cfg!(debug_assertions) {
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target/intent-build/out/intent")
        } else {
            std::env::current_exe().ok()?.parent()?.join("intent")
        };
        let mut child = Command::new(folder.join("intent.exe"))
            .current_dir(folder)
            .creation_flags(0x08000000)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let out = child.stdout.take()?;
        let (tx, replies) = sync_channel(1);
        thread::spawn(move || {
            for reply in BufReader::new(out).lines().map_while(Result::ok) {
                if tx.send(reply).is_err() {
                    break;
                }
            }
        });
        Some(Self {
            child,
            replies,
            previous: String::new(),
            ready: false,
        })
    }

    pub(super) fn accept(&mut self, text: &str, signal: &Signal) -> Option<bool> {
        let input = self.child.stdin.as_mut()?;
        let line = serde_json::to_string(&(text, &self.previous)).ok()?;
        writeln!(input, "{line}").ok()?;
        input.flush().ok()?;
        let timeout = if self.ready {
            Duration::from_millis(750)
        } else {
            Duration::from_secs(12)
        };
        let start = Instant::now();
        while start.elapsed() < timeout && signal.permitted() == Ok(true) {
            match self.replies.recv_timeout(Duration::from_millis(25)) {
                Ok(reply) => {
                    self.ready = true;
                    match reply.as_str() {
                        "accept" | "skip" => {
                            self.previous = text.to_owned();
                            if !text.ends_with(['.', '?', '!']) {
                                self.previous.push('.');
                            }
                            return Some(reply == "accept");
                        }
                        "review" => return Some(false),
                        _ => return None,
                    }
                }
                Err(RecvTimeoutError::Timeout) => continue,
                Err(RecvTimeoutError::Disconnected) => break,
            }
        }
        None
    }
}

impl Drop for Intent {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::Status;
    use std::sync::{atomic::AtomicBool, Mutex};

    #[test]
    #[ignore = "requires local packaged intent worker"]
    fn packaged_intent() {
        let mut worker = Intent::start().expect("worker missing");
        let signal = Signal {
            cancel: AtomicBool::new(false),
            heartbeat: Mutex::new(Instant::now()),
            status: Mutex::new(Status::new("live", None)),
        };
        let running = AtomicBool::new(true);
        thread::scope(|scope| {
            scope.spawn(|| {
                let start = Instant::now();
                while running.load(std::sync::atomic::Ordering::Relaxed)
                    && start.elapsed().as_secs() < 13
                {
                    *signal.heartbeat.lock().unwrap() = Instant::now();
                    thread::sleep(Duration::from_millis(100));
                }
            });
            for (text, expected) in [
                ("How would you test a clock?", true),
                ("Thank you for joining.", false),
                ("What would you do if...", false),
            ] {
                assert_eq!(worker.accept(text, &signal), Some(expected));
            }
            running.store(false, std::sync::atomic::Ordering::Relaxed);
        });
    }
}
