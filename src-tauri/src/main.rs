#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod answers;
#[cfg(windows)]
mod audio;
mod auth;
#[cfg(windows)]
mod feedback;
#[cfg(windows)]
mod groq;
#[cfg(windows)]
mod models;
#[cfg(windows)]
mod onboarding;
mod runtime;
#[cfg(windows)]
mod storage;
#[cfg(windows)]
mod updates;
#[cfg(windows)]
mod vault;

fn main() {
    #[cfg(windows)]
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--setup-local-models")) {
        if models::install().is_err() {
            std::process::exit(1);
        }
        return;
    }
    let builder = tauri::Builder::default()
        .manage(auth::Auth::default())
        .setup(|app| {
            use tauri::Manager;
            let window = app.get_webview_window("main").ok_or("window_missing")?;
            #[cfg(windows)]
            let first = onboarding::required();
            #[cfg(not(windows))]
            let first = false;
            if first {
                window.set_min_size(Some(tauri::LogicalSize::new(480, 440)))?;
                window.set_size(tauri::LogicalSize::new(560, 520))?;
                window.center()?;
            } else {
                window.maximize()?;
            }
            window.show()?;
            Ok(())
        });
    #[cfg(windows)]
    let builder = {
        use tauri::Manager;
        builder
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_global_shortcut::Builder::new().build())
            .manage(audio::Audio::default())
            .manage(answers::Answers::default())
            .manage(storage::Database::default())
            .on_page_load(|webview, _| {
                webview.state::<audio::Audio>().stop();
                webview.state::<answers::Answers>().stop();
            })
            .on_window_event(|window, event| {
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    window.state::<audio::Audio>().stop();
                    window.state::<answers::Answers>().stop();
                }
            })
            .invoke_handler(tauri::generate_handler![
                runtime::runtime_info,
                auth::auth_login,
                auth::auth_cancel,
                auth::auth_restore,
                auth::auth_logout,
                feedback::feedback_send,
                updates::check_update,
                updates::install_update,
                updates::open_groq_keys,
                updates::open_sponsor,
                updates::open_release,
                onboarding::system_check,
                onboarding::finish_setup,
                models::model_status,
                models::setup_models,
                audio::audio_sources,
                audio::test_microphones,
                audio::open_meet,
                audio::audio_status,
                audio::audio_control,
                answers::generate_answer,
                answers::cancel_answer,
                vault::groq_slots,
                vault::groq_add,
                vault::groq_remove,
                groq::cloud_answer,
                storage::workspace_load,
                storage::workspace_write,
            ])
    };
    #[cfg(not(windows))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        runtime::runtime_info,
        auth::auth_login,
        auth::auth_cancel,
        auth::auth_restore,
        auth::auth_logout
    ]);
    builder
        .run(tauri::generate_context!())
        .expect("could not start Sidenote");
}
