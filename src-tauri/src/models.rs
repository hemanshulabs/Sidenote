use reqwest::blocking::Client;
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{self, Read, Write},
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
    time::Duration,
};

const ERROR: &str = "model_setup_failed";
const SPEECH: &str = "speech-b5907";
const ANSWERS: &str = "answers-b13304";
type Result<T> = std::result::Result<T, &'static str>;

#[derive(serde::Deserialize)]
struct Asset {
    group: String,
    name: String,
    url: String,
    sha: String,
}

#[derive(serde::Serialize)]
pub struct Status {
    speech: bool,
    answers: bool,
    running: bool,
    progress: Option<u8>,
}

pub(crate) fn root() -> Result<PathBuf> {
    Ok(PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or(ERROR)?).join("app.sidenote.desktop"))
}

fn ready(dir: &Path, speech: bool) -> bool {
    let files: &[(&str, u64)] = if speech {
        &[
            ("whisper-cli.exe", 500736),
            ("whisper.dll", 1315840),
            ("speech.bin", 77704715),
            ("vad.bin", 885098),
        ]
    } else {
        &[
            ("llama-completion.exe", 10240),
            ("llama-completion-impl.dll", 142848),
            ("llama.dll", 4438528),
            ("model.gguf", 491400032),
        ]
    };
    files.iter().all(|(name, size)| {
        dir.join(name)
            .metadata()
            .is_ok_and(|f| f.is_file() && f.len() == *size)
    }) && ["ggml.dll", "ggml-base.dll", "ggml-cpu-x64.dll"]
        .iter()
        .all(|f| dir.join(f).is_file())
}

pub fn runtime(speech: bool) -> Option<PathBuf> {
    let dir = root().ok()?.join(if speech { SPEECH } else { ANSWERS });
    ready(&dir, speech).then_some(dir)
}

fn lock(root: &Path) -> Result<Option<File>> {
    fs::create_dir_all(root).map_err(|_| ERROR)?;
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(root.join("models.lock"))
        .map_err(|_| ERROR)?;
    match file.try_lock() {
        Ok(()) => Ok(Some(file)),
        Err(std::fs::TryLockError::WouldBlock) => Ok(None),
        Err(_) => Err(ERROR),
    }
}

#[tauri::command]
pub fn model_status() -> Result<Status> {
    let root = root()?;
    let running = lock(&root)?.is_none();
    Ok(Status {
        speech: ready(&root.join(SPEECH), true),
        answers: ready(&root.join(ANSWERS), false),
        running,
        progress: fs::read_to_string(root.join("models.progress"))
            .ok()
            .and_then(|s| s.parse().ok()),
    })
}

#[tauri::command]
pub fn setup_models() -> Result<()> {
    let status = model_status()?;
    if status.running || (status.speech && status.answers) {
        return Ok(());
    }
    Command::new(std::env::current_exe().map_err(|_| ERROR)?)
        .arg("--setup-local-models")
        .creation_flags(0x08000000)
        .spawn()
        .map_err(|_| ERROR)?;
    Ok(())
}

fn verified(
    mut input: impl Read,
    output: &mut impl Write,
    sha: &str,
    mut progress: impl FnMut(u64),
) -> Result<()> {
    let mut hash = Sha256::new();
    let mut buf = vec![0; 128 * 1024];
    let mut total = 0;
    loop {
        let n = input.read(&mut buf).map_err(|_| ERROR)?;
        if n == 0 {
            break;
        }
        total += n as u64;
        if total > 600_000_000 {
            return Err(ERROR);
        }
        hash.update(&buf[..n]);
        output.write_all(&buf[..n]).map_err(|_| ERROR)?;
        progress(total);
    }
    if format!("{:x}", hash.finalize()) != sha {
        return Err(ERROR);
    }
    Ok(())
}

fn extract(archive: &Path, dir: &Path, speech: bool) -> Result<()> {
    let mut zip =
        zip::ZipArchive::new(File::open(archive).map_err(|_| ERROR)?).map_err(|_| ERROR)?;
    let prefix = if speech { "Release/" } else { "" };
    let exe = if speech {
        "whisper-cli.exe"
    } else {
        "llama-completion.exe"
    };
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(|_| ERROR)?;
        let Some(name) = entry.name().strip_prefix(prefix) else {
            continue;
        };
        if name.contains(['/', '\\', ':']) || !(name == exe || name.ends_with(".dll")) {
            continue;
        }
        let mut out = File::create(dir.join(name)).map_err(|_| ERROR)?;
        io::copy(&mut entry, &mut out).map_err(|_| ERROR)?;
    }
    Ok(())
}

fn package(root: &Path, client: &Client, assets: &[Asset], speech: bool) -> Result<()> {
    let target = root.join(if speech { SPEECH } else { ANSWERS });
    if ready(&target, speech) {
        return Ok(());
    }
    let stage = tempfile::tempdir_in(root).map_err(|_| ERROR)?;
    let dir = stage.path().join("verified");
    fs::create_dir(&dir).map_err(|_| ERROR)?;
    let marker = root.join("models.progress");
    let group = if speech { "speech" } else { "answers" };
    let files: Vec<_> = assets.iter().filter(|a| a.group == group).collect();
    let mut last = None;
    for (i, asset) in files.iter().enumerate() {
        let archive = asset.name.ends_with(".zip");
        let file = if archive {
            stage.path().join("runtime.zip")
        } else {
            dir.join(&asset.name)
        };
        let mut downloaded = false;
        for attempt in 0..3 {
            if attempt > 0 {
                std::thread::sleep(Duration::from_secs(attempt * 2));
            }
            let Ok(response) = client
                .get(&asset.url)
                .send()
                .and_then(|r| r.error_for_status())
            else {
                continue;
            };
            let size = response.content_length().unwrap_or(0);
            let mut output = File::create(&file).map_err(|_| ERROR)?;
            if verified(response, &mut output, &asset.sha, |n| {
                let part = (n * 100).checked_div(size).unwrap_or(0).min(99);
                let percent = (i as u64 * 100 + part) / files.len() as u64;
                if last != Some(percent) {
                    let _ = fs::write(&marker, percent.to_string());
                    last = Some(percent);
                }
            })
            .is_ok()
            {
                downloaded = true;
                break;
            }
        }
        if !downloaded {
            return Err(ERROR);
        }
        if archive {
            extract(&file, &dir, speech)?;
        }
    }
    if !ready(&dir, speech) {
        return Err(ERROR);
    }
    // The runtime is visible only after the complete package has been verified.
    let old = stage.path().join("previous");
    if target.exists() {
        fs::rename(&target, &old).map_err(|_| ERROR)?;
    }
    if fs::rename(&dir, &target).is_err() {
        if old.exists() && fs::rename(&old, &target).is_err() {
            let _ = stage.keep();
        }
        return Err(ERROR);
    }
    Ok(())
}

pub fn install() -> Result<()> {
    let root = root()?;
    let Some(_guard) = lock(&root)? else {
        return Ok(());
    };
    let assets: Vec<Asset> =
        serde_json::from_str(include_str!("../models.json")).map_err(|_| ERROR)?;
    let client = Client::builder()
        .https_only(true)
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(1800))
        .user_agent("Sidenote-Model-Setup")
        .build()
        .map_err(|_| ERROR)?;
    let marker = root.join("models.progress");
    let _ = fs::remove_file(&marker);
    let speech = package(&root, &client, &assets, true);
    let _ = fs::remove_file(&marker);
    let answers = package(&root, &client, &assets, false);
    let _ = fs::remove_file(marker);
    speech.and(answers)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_changed_bytes() {
        let sha = format!("{:x}", Sha256::digest(b"synthetic"));
        assert!(verified(&b"synthetic"[..], &mut io::sink(), &sha, |_| {}).is_ok());
        assert!(verified(&b"changed"[..], &mut io::sink(), &sha, |_| {}).is_err());
    }
    #[test]
    fn only_one_worker_per_user() {
        let temp = tempfile::tempdir().unwrap();
        let guard = lock(temp.path()).unwrap().unwrap();
        assert!(lock(temp.path()).unwrap().is_none());
        drop(guard);
        assert!(lock(temp.path()).unwrap().is_some());
    }
}
