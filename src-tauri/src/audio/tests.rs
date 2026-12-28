use super::*;
use std::{
    io::Write,
    process::{Command, Stdio},
};

#[test]
fn controls_fail_closed() {
    let mut engine = Engine::default();
    let fake = Source {
        kind: "meet".into(),
        pid: std::process::id(),
        stamp: "stale".into(),
    };
    assert_eq!(
        engine
            .change("start", Some(fake.clone()), false)
            .unwrap_err(),
        "permission"
    );
    assert_eq!(
        engine.change("start", Some(fake), true).unwrap_err(),
        "source_lost"
    );
    let mic = Source {
        kind: "microphone".into(),
        pid: 0,
        stamp: "invalid".into(),
    };
    assert_eq!(
        engine
            .change("test_mic", Some(mic.clone()), false)
            .unwrap_err(),
        "permission"
    );
    assert!(engine.change("start", Some(mic.clone()), true).is_err());
    assert!(engine.change("test_mic", Some(mic), true).is_err());
    assert!(engine.change("resume", None, true).is_err());
    assert!(engine.change("pause", None, false).is_err());
    assert_eq!(engine.change("stop", None, false).unwrap().phase, "idle");
}

#[test]
fn expired_heartbeat_ends_capture() {
    let signal = Signal {
        cancel: AtomicBool::new(false),
        heartbeat: Mutex::new(Instant::now() - Duration::from_secs(6)),
        status: Mutex::new(Status::new("live", None)),
    };
    assert_eq!(signal.permitted(), Err("disconnected"));
}

fn tone() {
    use windows_sys::Win32::Media::Audio::{PlaySoundW, SND_MEMORY, SND_NODEFAULT, SND_SYNC};
    // Quiet 0.6-second 440 Hz PCM wave. No external files or microphone.
    let samples = 26460_u32;
    let mut wave = b"RIFF".to_vec();
    wave.extend((36 + samples * 2).to_le_bytes());
    wave.extend(b"WAVEfmt ");
    wave.extend(16_u32.to_le_bytes());
    wave.extend([1, 0, 1, 0]);
    wave.extend(44100_u32.to_le_bytes());
    wave.extend(88200_u32.to_le_bytes());
    wave.extend([2, 0, 16, 0]);
    wave.extend(b"data");
    wave.extend((samples * 2).to_le_bytes());
    for i in 0..samples {
        let sample = ((std::f32::consts::TAU * 440.0 * i as f32 / 44100.0).sin() * 1200.0) as i16;
        wave.extend(sample.to_le_bytes());
    }
    // SAFETY: PlaySound borrows this complete RIFF buffer synchronously.
    let ok = unsafe {
        PlaySoundW(
            wave.as_ptr().cast(),
            std::ptr::null_mut(),
            SND_MEMORY | SND_NODEFAULT | SND_SYNC,
        )
    };
    assert_ne!(ok, 0);
}

#[test]
#[ignore = "child of the Windows isolation smoke test"]
fn tone_child() {
    let mut line = String::new();
    if std::io::stdin().read_line(&mut line).unwrap() > 0 {
        tone();
        thread::sleep(Duration::from_millis(500));
    }
}

fn maximum(worker: &Worker, duration_ms: u64) -> u8 {
    let start = Instant::now();
    let mut peak = 0;
    while start.elapsed() < Duration::from_millis(duration_ms) {
        let status = worker.snapshot();
        assert_ne!(status.phase, "error", "{:?}", status.error);
        peak = peak.max(status.level);
        thread::sleep(Duration::from_millis(25));
    }
    peak
}

#[test]
#[ignore = "plays two synthetic tones and requires Windows audio"]
fn process_isolation() {
    let mut child = Command::new(std::env::current_exe().unwrap())
        .args(["--ignored", "--exact", "audio::tests::tone_child"])
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .spawn()
        .unwrap();
    let target = sources::Target::open("synthetic", child.id()).unwrap();
    let worker = Worker::start(target).unwrap();
    assert_eq!(maximum(&worker, 600), 0);
    assert_eq!(worker.snapshot().phase, "live");
    let other = thread::spawn(tone);
    let unrelated = maximum(&worker, 900);
    other.join().unwrap();
    assert_eq!(unrelated, 0);
    child.stdin.take().unwrap().write_all(b"play\n").unwrap();
    let selected = maximum(&worker, 900);
    assert!(child.wait().unwrap().success());
    thread::sleep(Duration::from_millis(250));
    assert_eq!(worker.snapshot().error, Some("source_lost"));
    println!("Synthetic level: {selected}, unrelated: {unrelated}. Source exit detected.");
    assert!(selected > 0);
}

#[test]
#[ignore = "isolated Chrome with a local synthetic Web Audio page, no meeting"]
fn chrome_playback() {
    let profile = std::env::current_dir()
        .unwrap()
        .join("target")
        .join(format!("chrome-audio-{}", std::process::id()));
    let html = "data:text/html,<script>const c=new AudioContext(),o=c.createOscillator(),g=c.createGain();g.gain.value=0.025;o.connect(g).connect(c.destination);o.start();o.stop(7)</script>";
    let child = Command::new(sources::chrome().unwrap())
        .arg(format!("--user-data-dir={}", profile.display()))
        .args([
            "--headless=new",
            "--no-first-run",
            "--disable-background-networking",
            "--disable-extensions",
            "--disable-sync",
            "--disable-default-apps",
            "--no-default-browser-check",
            "--autoplay-policy=no-user-gesture-required",
            html,
        ])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut engine = Engine {
        meet: Some(child),
        ..Default::default()
    };
    let result = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        let source = sources::targets(engine.meet.as_mut())
            .into_iter()
            .find(|target| target.source.kind == "meet")
            .unwrap()
            .source;
        engine.change("start", Some(source.clone()), true).unwrap();
        let first = maximum(engine.worker.as_ref().unwrap(), 3500);
        assert_eq!(engine.change("pause", None, false).unwrap().phase, "paused");
        assert!(engine.worker.is_none());
        assert_eq!(engine.status().level, 0);
        assert_eq!(
            engine.change("resume", None, true).unwrap().source,
            Some(source)
        );
        let resumed = maximum(engine.worker.as_ref().unwrap(), 1700);
        assert_eq!(engine.change("stop", None, false).unwrap().phase, "idle");
        println!("Chrome synthetic playback level: {first}, after resume: {resumed}");
        assert!(first > 0 && resumed > 0);
    }));
    engine.stop();
    let mut chrome = engine.meet.take().unwrap();
    let _ = chrome.kill();
    let _ = chrome.wait();
    if let Err(error) = result {
        std::panic::resume_unwind(error);
    }
}
