use crate::models;
use std::{fs, os::windows::ffi::OsStrExt, path::Path};
use windows_sys::Win32::{
    Storage::FileSystem::GetDiskFreeSpaceExW,
    System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX},
};

const ERROR: &str = "setup_unavailable";
const MARKER: &str = "setup-complete-v1";

fn needs_setup(root: &Path) -> bool {
    !root.join(MARKER).is_file() && !root.join("workspace.sqlite3").is_file()
}

pub fn required() -> bool {
    models::root().map_or(true, |root| needs_setup(&root))
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Check {
    Processor,
    Memory,
    Storage,
}

#[tauri::command]
pub async fn system_check(check: Check) -> Result<u64, &'static str> {
    match check {
        Check::Processor if cfg!(target_arch = "x86_64") => std::thread::available_parallelism()
            .map(|threads| threads.get() as u64)
            .map_err(|_| ERROR),
        Check::Processor => Err("requires_x64"),
        Check::Memory => {
            let mut memory = MEMORYSTATUSEX {
                dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
                ..Default::default()
            };
            // The initialized output buffer stays live for the call.
            if unsafe { GlobalMemoryStatusEx(&mut memory) } == 0 {
                return Err(ERROR);
            }
            Ok(memory.ullTotalPhys >> 20)
        }
        Check::Storage => {
            let root = models::root()?;
            fs::create_dir_all(&root).map_err(|_| ERROR)?;
            let _probe = tempfile::tempfile_in(&root).map_err(|_| ERROR)?;
            let path: Vec<u16> = root.as_os_str().encode_wide().chain([0]).collect();
            let mut available = 0;
            // The terminated path and output buffer stay live for the call.
            if unsafe {
                GetDiskFreeSpaceExW(
                    path.as_ptr(),
                    &mut available,
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                )
            } == 0
            {
                return Err(ERROR);
            }
            Ok(available >> 20)
        }
    }
}

#[tauri::command]
pub fn finish_setup(window: tauri::WebviewWindow, accepted: bool) -> Result<(), &'static str> {
    if !accepted || models::runtime(true).is_none() || models::runtime(false).is_none() {
        return Err(ERROR);
    }
    fs::write(models::root()?.join(MARKER), b"1").map_err(|_| ERROR)?;
    window
        .set_min_size(Some(tauri::LogicalSize::new(760, 560)))
        .map_err(|_| ERROR)?;
    window
        .set_size(tauri::LogicalSize::new(1120, 760))
        .map_err(|_| ERROR)?;
    window.maximize().map_err(|_| ERROR)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_new_workspaces_need_onboarding() {
        for file in [MARKER, "workspace.sqlite3"] {
            let dir = tempfile::tempdir().unwrap();
            assert!(needs_setup(dir.path()));
            fs::write(dir.path().join(file), b"1").unwrap();
            assert!(!needs_setup(dir.path()));
        }
    }
}
