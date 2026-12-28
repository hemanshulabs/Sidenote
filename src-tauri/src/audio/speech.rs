use super::Signal;
use std::{
    io::{Read, Write},
    os::windows::process::CommandExt,
    path::PathBuf,
    process::{Command, Stdio},
    sync::{
        mpsc::{sync_channel, Receiver, SyncSender},
        Arc,
    },
    thread,
    time::{Duration, Instant},
};

fn runtime() -> Option<PathBuf> {
    crate::models::runtime(true)
}

fn question(text: &str) -> bool {
    let line = text.trim().to_ascii_lowercase();
    if line.ends_with("...") || line.ends_with('…') {
        return false;
    }
    // Strip conversational fillers for matching only, never from the draft input.
    let words: Vec<_> = line
        .split_whitespace()
        .map(|w| w.trim_matches([',', '.', '?', '!', ':', ';']))
        .filter(|w| !w.is_empty())
        .skip_while(|w| {
            matches!(
                *w,
                "so" | "okay"
                    | "ok"
                    | "well"
                    | "um"
                    | "uh"
                    | "now"
                    | "and"
                    | "please"
                    | "alright"
                    | "right"
            )
        })
        .collect();
    let query = words.join(" ");
    if matches!(
        query.as_str(),
        "why"
            | "how"
            | "why not"
            | "how so"
            | "what else"
            | "introduce yourself"
            | "repeat that"
            | "repeat it"
            | "say that again"
            | "tell me more"
    ) {
        return true;
    }
    if words.len() < 2
        || matches!(
            words.last(),
            Some(&("if" | "the" | "a" | "to" | "would" | "could" | "about" | "through"))
        )
    {
        return false;
    }
    if words.len() == 2 {
        return line.ends_with('?')
            || matches!(
                words[0],
                "describe" | "explain" | "compare" | "implement" | "define"
            );
    }
    words.len() >= 3
        && (line.ends_with('?')
            || [
                "tell me ",
                "repeat your ",
                "going back to ",
                "back to ",
                "tell us ",
                "walk us ",
                "talk me through ",
                "define ",
                "give us ",
                "would you ",
                "did you ",
                "are you ",
                "is there ",
                "does ",
                "which ",
                "who ",
                "what's ",
                "what’s ",
                "i wonder how ",
                "i'm curious how ",
                "i'd like to know ",
                "i want to know ",
                "walk me ",
                "describe ",
                "explain ",
                "give me ",
                "write ",
                "please write ",
                "implement ",
                "compare ",
                "contrast ",
                "list ",
                "show me ",
                "solve ",
                "design ",
                "code ",
                "reverse ",
                "find ",
                "build ",
                "outline ",
                "how ",
                "why ",
                "what ",
                "when ",
                "where ",
                "can you ",
                "could you ",
                "have you ",
                "do you ",
            ]
            .iter()
            .any(|prefix| query.starts_with(prefix)))
}

fn wav(samples: &[i16]) -> Vec<u8> {
    let len = (samples.len() * 2) as u32;
    let mut out = b"RIFF".to_vec();
    out.extend((36 + len).to_le_bytes());
    out.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
    out.extend(16000u32.to_le_bytes());
    out.extend(32000u32.to_le_bytes());
    out.extend(b"\x02\0\x10\0data");
    out.extend(len.to_le_bytes());
    out.extend(samples.iter().flat_map(|x| x.to_le_bytes()));
    out
}

fn audio_context(samples: usize) -> &'static str {
    // Whisper uses 50 encoder positions per second. Keep over four seconds
    // of padding for short prompts and full context for longer speech.
    if samples <= 6 * 16000 {
        "512"
    } else {
        "0"
    }
}

fn recognize(samples: &[i16], signal: &Signal) -> Option<String> {
    let dir = runtime()?;
    let mut child = Command::new(dir.join("whisper-cli.exe"))
        .current_dir(dir)
        .args([
            "-m",
            "speech.bin",
            "--vad",
            "--vad-model",
            "vad.bin",
            "-ac",
            audio_context(samples.len()),
            "-nt",
            "-np",
            "-otxt",
            "-of",
            "-",
            "-f",
            "-",
        ])
        .creation_flags(0x08000000)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .ok()?;
    let mut input = child.stdin.take()?;
    let bytes = wav(samples);
    let writer = thread::spawn(move || input.write_all(&bytes));
    let output = child.stdout.take()?;
    let reader = thread::spawn(move || {
        let mut text = String::new();
        output.take(8192).read_to_string(&mut text).map(|_| text)
    });
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(exit)) if exit.success() => break,
            Ok(None)
                if signal.permitted() == Ok(true) && start.elapsed() < Duration::from_secs(30) =>
            {
                thread::sleep(Duration::from_millis(30))
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
        }
    }
    writer.join().ok()?.ok()?;
    let text = reader.join().ok()?.ok()?;
    Some(text.split_whitespace().collect::<Vec<_>>().join(" "))
}

#[derive(Default)]
struct Segment {
    sum: f32,
    frames: usize,
    samples: Vec<i16>,
    quiet: usize,
    voiced: usize,
}

impl Segment {
    fn push(&mut self, frame: &[u8; 8]) -> Option<Vec<i16>> {
        // Average stereo pairs and decimate 48 kHz to 16 kHz across packet boundaries.
        for channel in frame.as_chunks::<4>().0 {
            let sample = f32::from_le_bytes(*channel);
            if sample.is_finite() {
                self.sum += sample.clamp(-1., 1.);
            }
        }
        self.frames += 1;
        if self.frames != 3 {
            return None;
        }
        self.samples.push((self.sum * (32767. / 6.)) as i16);
        self.sum = 0.;
        self.frames = 0;
        let n = self.samples.len();
        if !n.is_multiple_of(320) {
            return None;
        }
        // Cheap 20 ms endpoint gate before Silero filters the complete utterance.
        let energy = self.samples[n - 320..]
            .iter()
            .map(|&v| i64::from(v).pow(2))
            .sum::<i64>();
        if energy > 320 * 120 * 120 {
            self.voiced += 1;
            self.quiet = 0;
        } else {
            self.quiet += 1;
        }
        if self.voiced == 0 && n >= 3200 {
            self.samples.drain(..320);
        }
        if (self.voiced > 0 && self.quiet >= 30) || n >= 320000 {
            let done = std::mem::take(self);
            return (done.voiced >= 10).then_some(done.samples);
        }
        None
    }
}

/// Applies one recognition result to the live status using the caller's
/// acceptance decision. A failed recognition is transient, so it is left alone
/// and the worker keeps listening.
fn accept_with_decision(status: &mut super::Status, result: Option<&str>, accepted: bool) {
    match result {
        Some(text) if accepted => {
            status.question = Some(text.chars().take(800).collect());
        }
        Some(_) => {
            // The speaker moved on: keeping the old question would make the
            // overlay answer something no longer being asked.
            status.question = None;
        }
        None => {}
    }
}

#[cfg(test)]
fn accept(status: &mut super::Status, result: Option<&str>) {
    accept_with_decision(status, result, result.is_some_and(question));
}

pub(super) struct Speech {
    segment: Segment,
    tx: SyncSender<Vec<i16>>,
}

/// The worker recognises one segment at a time and the channel holds one more,
/// so a busy recognition never blocks the audio thread. When both slots are
/// full the newest segment is dropped instead of growing memory without bound.
const QUEUE: usize = 1;

fn enqueue(tx: &SyncSender<Vec<i16>>, samples: Vec<i16>) -> bool {
    tx.try_send(samples).is_ok()
}

/// Reads segments until the sender closes, the capture stops, or the signal
/// disconnects. A failed recognition is transient: the worker keeps listening,
/// so the next utterance can still be recognised without restarting capture.
fn worker(
    rx: Receiver<Vec<i16>>,
    intent: Option<super::intent::Intent>,
    mut recognize: impl FnMut(&[i16]) -> Option<String>,
    signal: &Signal,
) {
    let mut intent = intent;
    while let Ok(samples) = rx.recv() {
        if signal.permitted() != Ok(true) {
            break;
        }
        let result = recognize(&samples);
        if signal.permitted() != Ok(true) {
            break;
        }
        let accepted = result.as_ref().is_some_and(|text| {
            if text.trim().is_empty() {
                return false;
            }
            if let Some(worker) = intent.as_mut() {
                if let Some(decision) = worker.accept(text, signal) {
                    return decision || question(text);
                }
                intent = None;
            }
            question(text)
        });
        if signal.permitted() != Ok(true) {
            break;
        }
        let mut status = signal.status.lock().unwrap();
        if status.phase != "live" {
            break;
        }
        // A timeout, launch failure or cancellation is transient: keep listening
        // instead of disabling speech for the rest of the session.
        accept_with_decision(&mut status, result.as_deref(), accepted);
    }
}

impl Speech {
    pub(super) fn start(signal: Arc<Signal>) -> Option<Self> {
        runtime()?;
        let (tx, rx) = sync_channel::<Vec<i16>>(QUEUE);
        let worker_signal = signal.clone();
        thread::Builder::new()
            .name("local-speech".into())
            .spawn(move || {
                worker(
                    rx,
                    super::intent::Intent::start(),
                    |samples| recognize(samples, &worker_signal),
                    &worker_signal,
                )
            })
            .ok()?;
        Some(Self {
            segment: Segment::default(),
            tx,
        })
    }

    pub(super) fn feed(&mut self, data: &[u8]) {
        for frame in data.as_chunks::<8>().0 {
            if let Some(samples) = self.segment.push(frame) {
                enqueue(&self.tx, samples);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn live_signal() -> Signal {
        let signal = Signal {
            cancel: false.into(),
            heartbeat: std::sync::Mutex::new(Instant::now()),
            status: std::sync::Mutex::new(super::super::Status::new("live", None)),
        };
        signal.status.lock().unwrap().speech = true;
        signal
    }

    #[test]
    fn worker_recovers_after_a_failed_recognition() {
        let (tx, rx) = sync_channel(2);
        let signal = Arc::new(live_signal());
        let worker_signal = signal.clone();
        let handle = thread::spawn(move || {
            worker(
                rx,
                None,
                |samples| {
                    if samples.first() == Some(&0) {
                        None
                    } else {
                        Some("What is a database?".into())
                    }
                },
                &worker_signal,
            )
        });
        tx.send(vec![0]).unwrap();
        tx.send(vec![1]).unwrap();
        drop(tx);
        handle.join().unwrap();
        let status = signal.status.lock().unwrap();
        assert!(status.speech, "a transient failure must not disable speech");
        assert_eq!(status.question.as_deref(), Some("What is a database?"));
    }

    #[test]
    fn a_full_queue_keeps_the_waiting_segment_and_drops_the_newest() {
        let (tx, rx) = sync_channel(1);
        assert!(enqueue(&tx, vec![1]));
        assert!(!enqueue(&tx, vec![2]));
        assert_eq!(rx.recv().unwrap(), vec![1]);
        assert!(enqueue(&tx, vec![3]));
    }

    #[test]
    #[ignore = "requires local speech and answer runtimes and Windows speech synthesis"]
    fn synthetic_pipeline() {
        let audio = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-File",
                "../scripts/test-speech.ps1",
                "-SyntheticPcm",
            ])
            .output()
            .unwrap();
        assert!(audio.status.success());
        let samples = audio
            .stdout
            .as_chunks::<2>()
            .0
            .iter()
            .copied()
            .map(i16::from_le_bytes)
            .collect::<Vec<_>>();
        let signal = Signal {
            cancel: false.into(),
            heartbeat: std::sync::Mutex::new(Instant::now()),
            status: std::sync::Mutex::new(super::super::Status::new("live", None)),
        };
        let start = Instant::now();
        let text = recognize(&samples, &signal).expect("speech unavailable");
        assert!(question(&text) && text.to_lowercase().contains("database"));
        println!("Speech complete after {} ms", start.elapsed().as_millis());
        let input = format!(
            r#"{{"role":"data engineer","candidateFacts":["Built SQL indexes for billing queries."],"question":{text:?}}}"#
        );
        let first = std::sync::atomic::AtomicBool::new(true);
        let answer = crate::answers::generate(
            input,
            crate::answers::Style::Spoken,
            || true,
            move |part| {
                if part.len() >= 12 && first.swap(false, std::sync::atomic::Ordering::Relaxed) {
                    println!("First 12+ bytes after {} ms", start.elapsed().as_millis());
                }
                true
            },
        )
        .expect("local answer unavailable");
        assert!(answer.to_lowercase().contains("index"));
        println!("Completed after {} ms", start.elapsed().as_millis());
    }
    #[test]
    fn synthetic_endpoint() {
        let mut s = Segment::default();
        let loud = [0, 0, 0, 63, 0, 0, 0, 63];
        for _ in 0..14400 {
            assert!(s.push(&loud).is_none());
        }
        let samples = (0..28800).find_map(|_| s.push(&[0; 8])).unwrap();
        assert_eq!(samples.len(), 14400);
        assert_eq!(samples[0], 16383);
        assert_eq!(wav(&samples).len(), 28844);
    }
    #[test]
    fn short_context_keeps_long_questions_intact() {
        assert_eq!(audio_context(6 * 16000), "512");
        assert_eq!(audio_context(6 * 16000 + 1), "0");
    }
    #[test]
    fn conversational_questions() {
        for text in [
            "So, um, how would you handle retries.",
            "Okay well could you explain caching",
            "Would you walk us through your approach.",
            "I'm curious how you tested it.",
            "And what about latency",
            "Why?",
            "How so.",
            "Explain indexing.",
            "Did you use queues",
            "Repeat that.",
            "Say that again.",
            "What’s your strategy.",
        ] {
            assert!(question(text), "{text}");
        }
        for text in [
            "Okay, thank you.",
            "I know how caching works.",
            "What would you do if...",
            "Can you",
            "So, what about",
            "Right?",
        ] {
            assert!(!question(text), "{text}");
        }
    }

    #[test]
    fn non_question_speech_clears_detected_question() {
        let mut status = super::super::Status::new("live", None);
        status.question = Some("What is a database?".into());
        status.speech = true;

        accept(&mut status, Some("Thank you for joining."));
        assert_eq!(status.question, None);

        accept(&mut status, Some("What is an index?"));
        assert_eq!(status.question.as_deref(), Some("What is an index?"));

        // A failed recognition is transient: the old question and speech state
        // stay put so the worker can try the next utterance.
        accept(&mut status, None);
        assert_eq!(status.question.as_deref(), Some("What is an index?"));
        assert!(status.speech);
    }

    #[test]
    fn prompts() {
        assert!(question("Explain how caching works."));
        assert!(question("What is a cache?"));
        assert!(question("Write a Python function."));
        assert!(question("Compare SQL and NoSQL."));
        assert!(question("List three tradeoffs."));
        assert!(!question("Thank you for joining."));
    }
}
