use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use reqwest::{Client, StatusCode, Url};
use serde::Deserialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::time::{Duration, Instant};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    sync::{oneshot, Mutex},
    time::timeout,
};

type Result<T> = std::result::Result<T, &'static str>;
const OFFLINE: &str = "auth_unavailable";
const VAULT: &str = "credential_unavailable";
const CONFIG: &str = "auth_not_configured";

#[derive(Deserialize)]
struct Tokens {
    access: String,
    refresh: String,
    #[serde(flatten)]
    profile: Profile,
}

// The webview only receives these display fields. Keep credentials in native code.
#[derive(Clone, Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    email: String,
    provider: Option<String>,
    display_name: Option<String>,
    photo_url: Option<String>,
}

struct Session {
    access: String,
    profile: Profile,
    renewed: Instant,
    checked: Instant,
}

#[derive(Default)]
pub struct Auth {
    session: Mutex<Option<Session>>,
    cancel: Mutex<Option<oneshot::Sender<()>>>,
}

#[cfg(windows)]
impl Auth {
    pub(crate) async fn require_session(&self) -> Result<()> {
        self.session
            .lock()
            .await
            .as_ref()
            .map(|_| ())
            .ok_or("auth_required")
    }
}

fn origin() -> Result<&'static str> {
    let value = option_env!("SIDENOTE_AUTH_ORIGIN").ok_or(CONFIG)?;
    let url = Url::parse(value).map_err(|_| CONFIG)?;
    if url.origin().ascii_serialization() != value
        || !(url.scheme() == "https"
            || (cfg!(debug_assertions)
                && url.scheme() == "http"
                && url.host_str() == Some("127.0.0.1")))
    {
        return Err(CONFIG);
    }
    Ok(value)
}

fn random() -> Result<String> {
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).map_err(|_| OFFLINE)?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}

fn entry() -> Result<keyring::Entry> {
    let service = format!(
        "app.sidenote.desktop/auth/{}",
        URL_SAFE_NO_PAD.encode(Sha256::digest(origin()?))
    );
    keyring::Entry::new(&service, "session").map_err(|_| VAULT)
}

fn saved() -> Result<Option<String>> {
    match entry()?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(_) => Err(VAULT),
    }
}

fn forget() -> Result<()> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err(VAULT),
    }
}

fn client() -> Result<Client> {
    Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| OFFLINE)
}

async fn post(path: &str, body: serde_json::Value) -> Result<reqwest::Response> {
    let response = client()?
        .post(format!("{}/auth/{path}", origin()?))
        .json(&body)
        .send()
        .await
        .map_err(|_| OFFLINE)?;
    match response.status() {
        StatusCode::UNAUTHORIZED => Err("auth_expired"),
        status if status.is_success() => Ok(response),
        _ => Err(OFFLINE),
    }
}

async fn install(slot: &mut Option<Session>, response: reqwest::Response) -> Result<Profile> {
    let tokens = response.json::<Tokens>().await.map_err(|_| OFFLINE)?;
    if entry()?.set_password(&tokens.refresh).is_err() {
        let _ = post("logout", json!({"refresh":tokens.refresh,"all":false})).await;
        return Err(VAULT);
    }
    *slot = Some(Session {
        access: tokens.access,
        profile: tokens.profile.clone(),
        renewed: Instant::now(),
        checked: Instant::now(),
    });
    Ok(tokens.profile)
}

fn callback(request: &str, port: u16, state: &str) -> Option<String> {
    let mut lines = request.split("\r\n");
    let target = lines
        .next()?
        .strip_prefix("GET /callback?")?
        .strip_suffix(" HTTP/1.1")?;
    let mut hosts = lines.filter_map(|line| {
        let (key, value) = line.split_once(':')?;
        key.eq_ignore_ascii_case("host").then(|| value.trim())
    });
    if hosts.next()? != format!("127.0.0.1:{port}") || hosts.next().is_some() {
        return None;
    }
    let (code, returned) = target.strip_prefix("code=")?.split_once("&state=")?;
    (returned == state
        && code.len() == 43
        && code
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_'))
    .then(|| code.to_owned())
}

async fn receive(listener: TcpListener, port: u16, state: &str) -> Result<(TcpStream, String)> {
    loop {
        let (mut stream, _) = listener.accept().await.map_err(|_| OFFLINE)?;
        let mut buf = [0; 8192];
        let read = async {
            let mut count = 0;
            while count < buf.len() {
                let size = stream.read(&mut buf[count..]).await.ok()?;
                if size == 0 {
                    break;
                }
                count += size;
                if let Some(end) = buf[..count].windows(4).position(|b| b == b"\r\n\r\n") {
                    return callback(std::str::from_utf8(&buf[..end]).ok()?, port, state);
                }
            }
            None
        };
        if let Ok(Some(code)) = timeout(Duration::from_secs(2), read).await {
            return Ok((stream, code));
        }
    }
}

#[tauri::command]
pub async fn auth_login(
    window: tauri::WebviewWindow,
    auth: tauri::State<'_, Auth>,
    light: Option<bool>,
) -> Result<Profile> {
    let base = origin()?;
    let theme = if light == Some(true) { "light" } else { "dark" };
    let mut slot = auth.session.try_lock().map_err(|_| "auth_busy")?;
    if slot.is_some() || saved()?.is_some() {
        return Err("auth_busy");
    }
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|_| OFFLINE)?;
    let port = listener.local_addr().map_err(|_| OFFLINE)?.port();
    let state = random()?;
    let verifier = random()?;
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let (send, cancel) = oneshot::channel();
    *auth.cancel.lock().await = Some(send);
    let waiting = async {
        open::that_detached(format!(
            "{base}/login#port={port}&state={state}&challenge={challenge}&theme={theme}"
        ))
        .map_err(|_| "browser_failed")?;
        timeout(Duration::from_secs(300), receive(listener, port, &state))
            .await
            .map_err(|_| "auth_timeout")?
    };
    let result = tokio::select! {
        _ = cancel => Err("auth_cancelled"),
        result = waiting => result,
    };
    auth.cancel.lock().await.take();
    let (mut stream, code) = result?;
    let result = async {
        let response = post("exchange", json!({"code":code,"verifier":verifier})).await?;
        install(&mut slot, response).await
    }
    .await;
    let status = if result.is_ok() { "complete" } else { "failed" };
    let redirect = format!("HTTP/1.1 303 See Other\r\nLocation: {base}/login?{status}#theme={theme}\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
    let _ = stream.write_all(redirect.as_bytes()).await;
    if result.is_ok() {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    result
}

#[tauri::command]
pub async fn auth_cancel(auth: tauri::State<'_, Auth>) -> Result<()> {
    if let Some(send) = auth.cancel.lock().await.take() {
        let _ = send.send(());
    }
    Ok(())
}

#[tauri::command]
pub async fn auth_restore(auth: tauri::State<'_, Auth>) -> Result<Option<Profile>> {
    let mut slot = auth.session.lock().await;
    if let Some(session) = slot.as_mut() {
        if session.renewed.elapsed() < Duration::from_secs(720) {
            if session.checked.elapsed() >= Duration::from_secs(60) {
                let response = client()?
                    .get(format!("{}/auth/me", origin()?))
                    .bearer_auth(&session.access)
                    .send()
                    .await
                    .map_err(|_| OFFLINE)?;
                if response.status() == StatusCode::UNAUTHORIZED {
                    *slot = None;
                    forget()?;
                    return Ok(None);
                }
                if !response.status().is_success() {
                    return Err(OFFLINE);
                }
                session.profile = response.json().await.map_err(|_| OFFLINE)?;
                session.checked = Instant::now();
            }
            return Ok(Some(session.profile.clone()));
        }
    }
    let Some(refresh) = saved()? else {
        *slot = None;
        return Ok(None);
    };
    match post("refresh", json!({"refresh":refresh})).await {
        Ok(response) => install(&mut slot, response).await.map(Some),
        Err("auth_expired") => {
            *slot = None;
            forget()?;
            Ok(None)
        }
        Err(error) => Err(error),
    }
}

#[tauri::command]
pub async fn auth_logout(auth: tauri::State<'_, Auth>, all: bool) -> Result<()> {
    let mut slot = auth.session.lock().await;
    if let Some(refresh) = saved()? {
        let result = post("logout", json!({"refresh":refresh,"all":all})).await;
        if all && result.is_err() {
            return Err(OFFLINE);
        }
        *slot = None;
        forget()?;
        if result.is_err() {
            return Err("auth_local_only");
        }
    }
    *slot = None;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_public_profile_fields_cross_ipc() {
        let mut response = json!({
            "access": "synthetic", "refresh": "synthetic", "email": "demo@example.invalid",
        });
        let legacy: Tokens = serde_json::from_value(response.clone()).unwrap();
        assert!(legacy.profile.photo_url.is_none());
        response["displayName"] = json!("Demo User");
        response["provider"] = json!("github");
        response["photoUrl"] = json!("https://avatars.githubusercontent.com/u/0");
        let tokens: Tokens = serde_json::from_value(response).unwrap();
        let profile = serde_json::to_value(tokens.profile).unwrap();
        assert_eq!(profile.as_object().unwrap().len(), 4);
        assert_eq!(profile["provider"], "github");
        assert_eq!(profile["displayName"], "Demo User");
        assert_eq!(
            profile["photoUrl"],
            "https://avatars.githubusercontent.com/u/0"
        );
        assert_eq!(profile["email"], "demo@example.invalid");
    }

    #[cfg(windows)]
    #[tokio::test]
    async fn workspace_requires_a_session() {
        let auth = Auth::default();
        assert_eq!(auth.require_session().await, Err("auth_required"));
        *auth.session.lock().await = Some(Session {
            access: "synthetic".into(),
            profile: Profile {
                email: "demo@example.invalid".into(),
                provider: None,
                display_name: None,
                photo_url: None,
            },
            renewed: Instant::now(),
            checked: Instant::now(),
        });
        assert!(auth.require_session().await.is_ok());
        *auth.session.lock().await = None;
        assert!(auth.require_session().await.is_err());
    }

    #[tokio::test]
    async fn loopback_ignores_invalid_request_then_accepts_browser() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let code = random().unwrap();
        let state = random().unwrap();
        let browser = async {
            for value in ["wrong", &state] {
                let mut stream = TcpStream::connect(addr).await.unwrap();
                let request = format!(
                    "GET /callback?code={code}&state={value} HTTP/1.1\r\nHost: {addr}\r\n\r\n"
                );
                stream.write_all(request.as_bytes()).await.unwrap();
            }
        };
        let (_, result) = tokio::join!(
            browser,
            timeout(
                Duration::from_secs(3),
                receive(listener, addr.port(), &state)
            )
        );
        let (_, received) = result.unwrap().unwrap();
        assert!(received == code);
    }

    #[test]
    fn requires_exact_loopback_and_state() {
        let code = random().unwrap();
        let request =
            format!("GET /callback?code={code}&state=expected HTTP/1.1\r\nHost: 127.0.0.1:5050");
        assert!(callback(&request, 5050, "expected").is_some());
        assert!(callback(&request, 5050, "different").is_none());
        assert!(callback(&request, 5051, "expected").is_none());
        assert!(callback(
            &request.replace("127.0.0.1", "example.invalid"),
            5050,
            "expected"
        )
        .is_none());
        assert!(callback(
            &request.replace("expected", "expected&state=expected"),
            5050,
            "expected"
        )
        .is_none());
    }
}
