use serde::Deserialize;
use serde_json::Value;
use std::{
    collections::HashMap,
    io::Read,
    sync::OnceLock,
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Deserialize)]
struct Topic {
    aliases: Vec<String>,
    source: String,
    answer: String,
    kind: Option<String>,
}

#[derive(Deserialize)]
struct Summary {
    text: String,
    fetched: u64,
}

type Sources = HashMap<String, Summary>;

fn catalog() -> &'static [Topic] {
    static TOPICS: OnceLock<Vec<Topic>> = OnceLock::new();
    TOPICS.get_or_init(|| serde_json::from_str(include_str!("topics.json")).unwrap_or_default())
}

fn load_sources() -> Option<Sources> {
    let file =
        std::fs::File::open(crate::models::root().ok()?.join("public-topics-v1.json")).ok()?;
    serde_json::from_reader(file.take(64000)).ok()
}

fn excerpt<'a>(sources: &'a Sources, topic: &Topic, now: u64) -> Option<&'a str> {
    let item = sources.get(&topic.source)?;
    let text = item.text.trim();
    (now.checked_sub(item.fetched)? < 30 * 86400
        && !text.is_empty()
        && text.chars().count() <= 400
        && !text.contains(['<', '>', '\n', '\r', '\0']))
    .then_some(text)
}

pub(super) enum Match {
    Direct(String),
    Context(String),
}

pub(super) fn lookup(input: &str) -> Option<Match> {
    let mut data: Value = serde_json::from_str(input).ok()?;
    if data.get("recent").is_some() {
        return None;
    }
    let question = data["question"].as_str()?;
    if question.len() > 800 || question.contains(['\n', '`', '<', '>']) {
        return None;
    }
    let q = question
        .trim()
        .trim_end_matches(['?', '.'])
        .to_ascii_lowercase();
    let q = q.strip_prefix("so, ").unwrap_or(&q);
    let q = ["can you ", "could you ", "would you "]
        .iter()
        .find_map(|s| q.strip_prefix(s))
        .unwrap_or(q);
    let q = q.strip_prefix("please ").unwrap_or(q);
    let mut selected = None;
    for topic in catalog() {
        let subject = if topic.kind.as_deref() == Some("diagnosis") {
            ["how would you ", "how do you "]
                .iter()
                .find_map(|s| q.strip_prefix(s))
                .and_then(|rest| {
                    ["diagnose ", "investigate ", "debug ", "troubleshoot "]
                        .iter()
                        .find_map(|s| rest.strip_prefix(s))
                })
        } else {
            [
                "what is ",
                "what's ",
                "define ",
                "explain ",
                "what are ",
                "describe ",
            ]
            .iter()
            .find_map(|s| q.strip_prefix(s))
            .or_else(|| q.strip_prefix("how does ")?.strip_suffix(" work"))
        };
        let subject = subject.map(|s| {
            s.strip_prefix("a ")
                .or_else(|| s.strip_prefix("an "))
                .unwrap_or(s)
        });
        if topic.aliases.iter().any(|a| Some(a.as_str()) == subject) {
            return Some(Match::Direct(topic.answer.clone()));
        }
        if topic.aliases.iter().any(|a| {
            q.match_indices(a).any(|(i, _)| {
                !q[..i].ends_with(char::is_alphanumeric)
                    && !q[i + a.len()..].starts_with(char::is_alphanumeric)
            })
        }) {
            // A multi-topic comparison needs a balanced answer.
            if selected.is_some() {
                return None;
            }
            selected = Some(topic);
        }
    }
    let topic = selected?;
    static SOURCES: OnceLock<Sources> = OnceLock::new();
    let sources = SOURCES.get_or_init(|| load_sources().unwrap_or_default());
    let now = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    let reference = excerpt(sources, topic, now).unwrap_or(&topic.answer);
    data["reference"] = Value::String(reference.to_string());
    let enriched = data
        .to_string()
        .replace('<', "\\u003c")
        .replace('>', "\\u003e");
    (enriched.len() <= 9000).then_some(Match::Context(enriched))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ask(q: &str) -> Option<Match> {
        lookup(&serde_json::json!({"question":q}).to_string())
    }

    #[test]
    fn specific_requests_keep_their_constraints() {
        assert_eq!(catalog().len(), 18);
        for t in catalog() {
            assert!(t.source.starts_with("https://"));
            let stem = if t.kind.is_some() {
                "How would you troubleshoot a "
            } else {
                "Explain "
            };
            assert!(matches!(
                ask(&format!("{stem}{}?", t.aliases[0])),
                Some(Match::Direct(_))
            ));
        }
        assert!(matches!(
            ask("What is DNS in one sentence?"),
            Some(Match::Context(_))
        ));
        assert!(matches!(
            ask("How have you used Redis?"),
            Some(Match::Context(_))
        ));
        assert!(ask("Compare HTTP and DNS.").is_none());
        assert!(ask("What is HTTPS?").is_none());
        assert!(lookup(r#"{"question":"What is HTTP?","recent":{}}"#).is_none());
    }

    #[test]
    fn rejects_stale_or_malformed_public_data() {
        let t = &catalog()[0];
        let mut entries = Sources::new();
        entries.insert(
            t.source.clone(),
            Summary {
                text: "Synthetic public fact.".into(),
                fetched: 1,
            },
        );
        assert_eq!(excerpt(&entries, t, 2), Some("Synthetic public fact."));
        assert!(excerpt(&entries, t, 0).is_none());
        assert!(excerpt(&entries, t, 30 * 86400 + 1).is_none());
        entries.get_mut(&t.source).unwrap().text = "<tag>".into();
        assert!(excerpt(&entries, t, 2).is_none());
    }

    #[test]
    #[ignore = "requires a refreshed local public research file"]
    fn public_search_retrieval() {
        let sources = load_sources().expect("public research unavailable");
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_secs();
        let mut count = 0;
        for topic in catalog()
            .iter()
            .filter(|t| t.source.starts_with("https://developer.mozilla.org/"))
        {
            let summary = excerpt(&sources, topic, now).expect("expected fresh public summary");
            let Some(Match::Context(input)) =
                ask(&format!("Explain {} in one sentence.", topic.aliases[0]))
            else {
                panic!("missing topic context");
            };
            let data: Value = serde_json::from_str(&input).unwrap();
            assert!(data["reference"].as_str() == Some(summary));
            count += 1;
        }
        assert_eq!(count, 11);
    }
}
