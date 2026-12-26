use crate::{
    answers::{Answers, Style},
    vault,
};
use reqwest::{redirect::Policy, Client};
use std::{
    sync::{atomic::Ordering, Mutex, OnceLock},
    time::{Duration, Instant},
};

const FAILED: &str = "cloud_unavailable";
static CLIENT: OnceLock<Client> = OnceLock::new();
static COOLDOWN: Mutex<[Option<Instant>; vault::COUNT as usize]> =
    Mutex::new([None; vault::COUNT as usize]);

#[derive(Default, serde::Deserialize)]
enum Model {
    #[default]
    #[serde(rename = "20b")]
    Fast,
    #[serde(rename = "120b")]
    Large,
}

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Prompt {
    #[serde(default, skip_serializing)]
    model: Model,
    question: String,
    candidate_facts: Vec<String>,
    #[serde(default)]
    role: String,
    #[serde(default)]
    job_requirements: String,
}

fn cooldown(status: u16, retry: Option<&str>) -> Option<Duration> {
    match status {
        429 => Some(Duration::from_secs(
            retry
                .and_then(|s| s.parse::<u64>().ok())
                .unwrap_or(60)
                .clamp(1, 86400),
        )),
        401 => Some(Duration::from_secs(300)),
        _ => None,
    }
}

async fn with_backups<F, Fut>(slots: Vec<u8>, mut send: F) -> Result<String, &'static str>
where
    F: FnMut(u8) -> Fut,
    Fut: std::future::Future<Output = Result<Result<String, Duration>, &'static str>>,
{
    for slot in slots {
        let index = (slot - 1) as usize;
        if COOLDOWN.lock().map_err(|_| FAILED)?[index].is_some_and(|until| until > Instant::now()) {
            continue;
        }
        match send(slot).await? {
            Ok(text) => return Ok(text),
            Err(delay) => {
                COOLDOWN.lock().map_err(|_| FAILED)?[index] = Some(Instant::now() + delay)
            }
        }
    }
    Err(FAILED)
}

#[derive(Default)]
struct Draft {
    pending: Vec<u8>,
    text: String,
    done: bool,
}

impl Draft {
    fn push(&mut self, chunk: &[u8]) -> Result<(), &'static str> {
        self.pending.extend_from_slice(chunk);
        let mut used = 0;
        for line in self.pending.split_inclusive(|b| *b == b'\n') {
            if !line.ends_with(b"\n") {
                break;
            }
            used += line.len();
            let Some(data) = line.strip_prefix(b"data:") else {
                continue;
            };
            if data.trim_ascii() == b"[DONE]" {
                break;
            }
            let event: serde_json::Value = serde_json::from_slice(data).map_err(|_| FAILED)?;
            if event.get("error").is_some() {
                return Err(FAILED);
            }
            let choice = &event["choices"][0];
            if let Some(content) = choice["delta"]["content"].as_str() {
                self.text.push_str(content);
            }
            if choice["finish_reason"] == "stop" {
                self.done = true;
            }
        }
        self.pending.drain(..used);
        if self.pending.len() > 65536 || self.text.len() > 16000 {
            return Err(FAILED);
        }
        Ok(())
    }
}

async fn request(
    prompt: Prompt,
    slots: Vec<u8>,
    style: Style,
    stream: tauri::ipc::Channel<String>,
) -> Result<String, &'static str> {
    if CLIENT.get().is_none() {
        let client = Client::builder()
            .https_only(true)
            .redirect(Policy::none())
            .no_proxy()
            .timeout(Duration::from_secs(18))
            .build()
            .map_err(|_| FAILED)?;
        let _ = CLIENT.set(client);
    }
    let client = CLIENT.get().ok_or(FAILED)?;
    let model = match prompt.model {
        Model::Fast => "openai/gpt-oss-20b",
        Model::Large => "openai/gpt-oss-120b",
    };
    let body = serde_json::json!({
        "model":model, "reasoning_effort":"low", "max_completion_tokens":style.tokens()+384, "stream":true,
        "messages":[{"role":"system","content":style.instruction()},{"role":"user","content":serde_json::to_string(&prompt).map_err(|_|FAILED)?}]
    });
    let body = &body;
    let stream = &stream;
    with_backups(slots, |slot| async move {
        let Some(key) = vault::read(slot)? else {
            return Ok(Err(Duration::ZERO));
        };
        let mut response = client
            .post("https://api.groq.com/openai/v1/chat/completions")
            .bearer_auth(key.as_str())
            .json(body)
            .send()
            .await
            .map_err(|_| FAILED)?;
        if let Some(delay) = cooldown(
            response.status().as_u16(),
            response
                .headers()
                .get("retry-after")
                .and_then(|h| h.to_str().ok()),
        ) {
            return Ok(Err(delay));
        }
        if !response.status().is_success() {
            return Err(FAILED);
        }
        let mut draft = Draft::default();
        let mut emitted = 0;
        let mut last = Instant::now();
        while let Some(chunk) = response.chunk().await.map_err(|_| FAILED)? {
            draft.push(&chunk)?;
            if draft.done {
                break;
            }
            if draft.text.len() > emitted
                && (emitted == 0 || last.elapsed() >= Duration::from_millis(40))
            {
                stream.send(draft.text.clone()).map_err(|_| FAILED)?;
                last = Instant::now();
                emitted = draft.text.len();
            }
        }
        if !draft.done || draft.text.trim().is_empty() {
            return Err(FAILED);
        }
        Ok(Ok(draft.text))
    })
    .await
}

#[tauri::command]
pub async fn cloud_answer(
    state: tauri::State<'_, Answers>,
    id: u32,
    prompt: Prompt,
    slots: Vec<u8>,
    consent: bool,
    style: Style,
    stream: tauri::ipc::Channel<String>,
) -> Result<String, &'static str> {
    if !consent
        || id == 0
        || slots.is_empty()
        || slots.len() > vault::COUNT as usize
        || slots
            .iter()
            .enumerate()
            .any(|(i, s)| !(1..=vault::COUNT).contains(s) || slots[..i].contains(s))
        || prompt.question.trim().is_empty()
        || prompt.question.chars().count() > 800
        || prompt.role.chars().count() > 80
        || prompt.job_requirements.chars().count() > 306
        || prompt.candidate_facts.len() > 3
        || prompt
            .candidate_facts
            .iter()
            .any(|s| s.chars().count() > 200)
    {
        return Err(FAILED);
    }
    let active = state.0.clone();
    active.store(id, Ordering::Release);
    let cancel = async {
        while active.load(Ordering::Acquire) == id {
            tokio::time::sleep(Duration::from_millis(40)).await;
        }
    };
    let result = tokio::select! {
        _ = cancel => Err(FAILED),
        answer = tokio::time::timeout(Duration::from_secs(if matches!(style, Style::Code) {18} else {9}),request(prompt,slots,style,stream)) => answer.unwrap_or(Err(FAILED))
    };
    active
        .compare_exchange(id, 0, Ordering::AcqRel, Ordering::Acquire)
        .map_err(|_| FAILED)?;
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn streams_only_content_across_chunk_boundaries() {
        let mut draft = Draft::default();
        let data = "data: {\"choices\":[{\"delta\":{\"reasoning\":\"ignored\",\"content\":\"a\\n  β\"}}]}\r\n\ndata: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n";
        for chunk in data.as_bytes().chunks(2) {
            draft.push(chunk).unwrap();
        }
        assert!(draft.done);
        assert_eq!(draft.text, "a\n  β");
    }
    #[test]
    fn rate_limited_key_is_skipped_on_the_next_question() {
        let mut attempts = Vec::new();
        tauri::async_runtime::block_on(async {
            for _ in 0..2 {
                let result = with_backups(vec![2, 1], |slot| {
                    attempts.push(slot);
                    std::future::ready(Ok(if slot == 2 {
                        Err(cooldown(429, Some("60")).unwrap())
                    } else {
                        Ok("synthetic".to_owned())
                    }))
                })
                .await;
                assert!(result.is_ok());
            }
        });
        assert_eq!(attempts, [2, 1, 1]);
    }
    #[test]
    fn honors_rate_limits() {
        assert_eq!(cooldown(429, Some("120")), Some(Duration::from_secs(120)));
        assert_eq!(cooldown(429, None), Some(Duration::from_secs(60)));
        assert!(cooldown(401, None).is_some());
        assert!(cooldown(500, None).is_none());
    }
    #[test]
    fn model_is_allowlisted_and_not_part_of_the_question() {
        let body = r#"{"model":"120b","question":"Example","candidateFacts":[],"role":"Tester","jobRequirements":"Testing"}"#;
        let prompt = serde_json::from_str::<Prompt>(body).unwrap();
        assert!(matches!(prompt.model, Model::Large));
        assert!(serde_json::to_value(prompt).unwrap().get("model").is_none());
        assert!(serde_json::from_str::<Prompt>(&body.replace("120b", "other")).is_err());
    }

    #[test]
    fn rejects_extra_private_fields() {
        assert!(serde_json::from_str::<Prompt>(
            r#"{"question":"Example","candidateFacts":[],"resume":"synthetic"}"#
        )
        .is_err());
    }
}
