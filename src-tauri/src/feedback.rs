use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Deserialize, Serialize)]
pub struct Payload {
    id: String,
    category: String,
    text: String,
    version: String,
    platform: String,
}

#[derive(Serialize, Deserialize)]
pub struct Sent {
    url: String,
    number: u64,
}

fn valid_endpoint(endpoint: &str) -> Option<reqwest::Url> {
    let url = reqwest::Url::parse(endpoint).ok()?;
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() {
        return None;
    }
    let host = url.host_str()?;
    if host.parse::<std::net::IpAddr>().is_ok() || matches!(host, "localhost" | "127.0.0.1" | "::1")
    {
        return None;
    }
    Some(url)
}

fn validate(payload: &Payload) -> Result<(), &'static str> {
    if payload.id.is_empty()
        || payload.id.len() > 64
        || !payload
            .id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
    {
        return Err("invalid");
    }
    if !matches!(payload.category.as_str(), "bug" | "idea" | "other") {
        return Err("invalid");
    }
    if payload.text.trim().is_empty() || payload.text.chars().count() > 2000 {
        return Err("invalid");
    }
    if payload.version.len() > 40 || payload.platform.len() > 20 {
        return Err("invalid");
    }
    Ok(())
}

fn map_status(status: reqwest::StatusCode) -> Result<(), &'static str> {
    if status.is_success() {
        return Ok(());
    }
    Err(if status.as_u16() == 429 {
        "rate_limited"
    } else if status.is_redirection() || status.is_client_error() {
        "rejected"
    } else {
        "server"
    })
}

fn feedback_client() -> Result<reqwest::Client, &'static str> {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "network")
}

#[tauri::command]
pub async fn feedback_send(endpoint: String, payload: Payload) -> Result<Sent, &'static str> {
    validate(&payload)?;
    let url = valid_endpoint(&endpoint).ok_or("invalid_endpoint")?;
    let response = feedback_client()?
        .post(url)
        .header("User-Agent", "Sidenote-Feedback")
        .json(&payload)
        .timeout(Duration::from_secs(15))
        .send()
        .await
        .map_err(|_| "network")?;
    map_status(response.status())?;
    let sent: Sent = response.json().await.map_err(|_| "server")?;
    if sent.number == 0 || sent.url.is_empty() {
        return Err("server");
    }
    Ok(sent)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn payload() -> Payload {
        Payload {
            id: "8f3d2a10-1111-4222-8333-444455556666".into(),
            category: "bug".into(),
            text: "Short synthetic note".into(),
            version: "0.4.0".into(),
            platform: "windows".into(),
        }
    }

    #[test]
    fn accepts_only_https_named_hosts() {
        assert!(valid_endpoint("https://sidenote-feedback.example.workers.dev").is_some());
        assert!(valid_endpoint("http://example.workers.dev").is_none());
        assert!(valid_endpoint("https://127.0.0.1").is_none());
        assert!(valid_endpoint("https://user@example.workers.dev").is_none());
    }

    #[test]
    fn validates_payload() {
        assert!(validate(&payload()).is_ok());
        let mut bad = payload();
        bad.category = "unknown".into();
        assert_eq!(validate(&bad), Err("invalid"));
        let mut bad = payload();
        bad.text = " ".into();
        assert_eq!(validate(&bad), Err("invalid"));
    }

    #[test]
    fn rejects_redirects_and_builds_no_redirect_client() {
        assert!(feedback_client().is_ok());
        for code in [
            reqwest::StatusCode::MOVED_PERMANENTLY,
            reqwest::StatusCode::FOUND,
            reqwest::StatusCode::TEMPORARY_REDIRECT,
            reqwest::StatusCode::PERMANENT_REDIRECT,
        ] {
            assert_eq!(map_status(code), Err("rejected"));
        }
        assert_eq!(map_status(reqwest::StatusCode::OK), Ok(()));
        assert_eq!(
            map_status(reqwest::StatusCode::TOO_MANY_REQUESTS),
            Err("rate_limited")
        );
        assert_eq!(
            map_status(reqwest::StatusCode::INTERNAL_SERVER_ERROR),
            Err("server")
        );
    }
}
