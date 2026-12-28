use serde_json::{json, Value};
use std::{io::Read, time::Duration};

// Only static article names can cross the network boundary.
struct Topic {
    aliases: &'static [&'static str],
    article: &'static str,
    guide: &'static str,
}

const TOPICS: &[Topic] = &[
    Topic { aliases: &["binary search", "binarysearch"], article: "Binary search algorithm", guide: "For a sorted array halve the remaining interval. Lower bound uses [lo,hi), hi=n, lo=mid+1 when a[mid] is smaller, else hi=mid. Check bounds and equality. O(log n) time, O(1) iterative space." },
    Topic { aliases: &["two sum", "2sum", "twosum"], article: "Hash table", guide: "For two distinct indices, look up target minus current value before storing the current index. Expected O(n) time and O(n) space. Handle duplicates and no solution." },
    Topic { aliases: &["merge sort", "mergesort"], article: "Merge sort", guide: "Split until length at most one. Merge sorted halves, taking left on ties for stability. Array version O(n log n) time, O(n) extra space." },
    Topic { aliases: &["quick sort", "quicksort"], article: "Quicksort", guide: "Partition around a pivot. Recurse on strictly smaller ranges. Random pivot gives expected O(n log n) time, worst O(n squared). Three-way partition helps duplicates." },
    Topic { aliases: &["bfs", "breadth first search"], article: "Breadth-first search", guide: "Use a FIFO queue and mark visited on enqueue. Shortest paths for unweighted graphs. Adjacency lists O(V+E) time and O(V) auxiliary space." },
    Topic { aliases: &["dfs", "depth first search"], article: "Depth-first search", guide: "Use a stack or recursion and visited set. Traverse all components if required. Adjacency lists O(V+E) time, O(V) auxiliary space." },
    Topic { aliases: &["dijkstra", "dijkstras"], article: "Dijkstra's algorithm", guide: "Requires nonnegative weights. Initialize source distance zero, relax edges from a min heap and skip stale entries. Test unreachable nodes." },
    Topic { aliases: &["lru cache"], article: "Cache replacement policies", guide: "Hash map plus doubly linked list. Move hits and updates to most recent. Evict least recent on overflow. Expected O(1) get and put. Check zero capacity." },
    Topic { aliases: &["palindrome"], article: "Palindrome", guide: "For a direct palindrome check compare opposite ends moving inward. O(n) time. Normalize case and punctuation only if requested. Empty and single-character strings are palindromes." },
    Topic { aliases: &["fibonacci"], article: "Fibonacci sequence", guide: "With F(0)=0 and F(1)=1, advance (a,b) to (b,a+b) n times then return a. O(n) additions, two accumulators. Check overflow." },
    Topic { aliases: &["reverse a linked list", "reverse linked list"], article: "Linked list", guide: "For a singly linked list save next before redirecting current.next to previous. Advance both pointers. Return previous. O(n) time and O(1) extra space." },
    Topic { aliases: &["reverse a string", "reverses a string", "reverse string"], article: "String (computer science)", guide: "For Python str use s[::-1] for reversed code points. O(n) time and output space. Grapheme clusters require separate handling." },
];

fn examples(article: &str) -> Option<Value> {
    match article {
        "Binary search algorithm" => {
            let a = [1, 3, 3, 8];
            Some(
                json!({"array":a,"lower_bound_for_3_and_9":[a.partition_point(|x| *x < 3),a.partition_point(|x| *x < 9)]}),
            )
        }
        "Hash table" => {
            let a = [3, 3, 7];
            let pair = (0..a.len())
                .find_map(|i| (i + 1..a.len()).find(|&j| a[i] + a[j] == 6).map(|j| [i, j]));
            Some(json!({"array":a,"target":6,"zero_based_indices":pair}))
        }
        "Merge sort" | "Quicksort" => {
            let mut a = [3, -1, 3, 0];
            let input = a;
            a.sort();
            Some(json!({"input":input,"ascending":a}))
        }
        "Fibonacci sequence" => Some(
            json!({"first_seven_from_zero":(0..7).scan((0,1), |s,_| {let a=s.0; *s=(s.1,a+s.1); Some(a)}).collect::<Vec<_>>()}),
        ),
        "Palindrome" => Some(
            json!({"abba":"abba".chars().eq("abba".chars().rev()),"abc":"abc".chars().eq("abc".chars().rev())}),
        ),
        "String (computer science)" => Some(json!({"abc":"abc".chars().rev().collect::<String>()})),
        _ => None,
    }
}

fn extract(bytes: &[u8], article: &str) -> Option<String> {
    let data: Value = serde_json::from_slice(bytes).ok()?;
    let page = data.pointer("/query/pages/0")?;
    if page["title"].as_str()? != article {
        return None;
    }
    let text = page["extract"]
        .as_str()?
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    if text.is_empty() || text.contains(['<', '>']) {
        return None;
    }
    Some(text.chars().take(300).collect())
}

fn wikipedia(topic: &Topic) -> Option<String> {
    if std::env::var("SIDENOTE_CODE_WIKIPEDIA").as_deref() != Ok("1") {
        return None;
    }
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_millis(1500))
        .redirect(reqwest::redirect::Policy::none())
        .user_agent("Sidenote/0.5 (https://github.com/hemanshulabs/Sidenote)")
        .build()
        .ok()?;
    let response = client
        .get("https://en.wikipedia.org/w/api.php")
        .query(&[
            ("action", "query"),
            ("format", "json"),
            ("formatversion", "2"),
            ("prop", "extracts"),
            ("exintro", "1"),
            ("explaintext", "1"),
            ("exchars", "400"),
            ("titles", topic.article),
        ])
        .send()
        .ok()?;
    if !response.status().is_success() {
        return None;
    }
    let mut bytes = Vec::new();
    response.take(16385).read_to_end(&mut bytes).ok()?;
    if bytes.len() > 16384 {
        return None;
    }
    extract(&bytes, topic.article)
}

fn enrich(input: &str, lookup: impl FnOnce(&Topic) -> Option<String>) -> Option<String> {
    let data: Value = serde_json::from_str(input).ok()?;
    let question = data["question"].as_str()?;
    if question.chars().count() > 800 {
        return None;
    }
    let words = question
        .split(|c: char| !c.is_alphanumeric())
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
        .to_ascii_lowercase();
    let padded = format!(" {words} ");
    let topic = TOPICS
        .iter()
        .filter_map(|t| {
            t.aliases
                .iter()
                .filter_map(|a| padded.find(&format!(" {a} ")))
                .min()
                .map(|i| (i, t))
        })
        .min_by_key(|(i, _)| *i)?
        .1;
    let mut result = json!({"question": question, "reference":topic.guide});
    if let Some(recent) = data.get("recent") {
        result["recent"] = recent.clone();
    }
    if let Some(example) = examples(topic.article) {
        result["illustrativeTest"] = example;
    }
    if let Some(text) = lookup(topic) {
        result["wikipedia"] = json!({"article":topic.article,"excerpt":text});
    }
    Some(
        result
            .to_string()
            .replace('<', "\\u003c")
            .replace('>', "\\u003e"),
    )
}

pub(super) fn prepare(input: String, style: super::Style) -> String {
    if matches!(style, super::Style::Code) {
        if let Some(result) = enrich(&input, wikipedia) {
            return result;
        }
    }
    input
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_coding_gets_tools() {
        let input = r#"{"question":"Explain binary search"}"#;
        for style in [
            super::super::Style::Spoken,
            super::super::Style::Table,
            super::super::Style::Steps,
            super::super::Style::Bullets,
        ] {
            assert_eq!(prepare(input.into(), style), input);
        }
        assert!(enrich(r#"{"question":"Write a custom parser"}"#, |_| panic!()).is_none());
    }

    #[test]
    fn bounded_topic_lookup_and_safe_fallback() {
        let input = r#"{"question":"Implement binary-search for x \u003c 3, synthetic marker","role":"discard me"}"#;
        let output = enrich(input, |topic| {
            assert_eq!(topic.article, "Binary search algorithm");
            None
        })
        .unwrap();
        assert!(!output.contains(['<', '>', '\n']));
        let data: Value = serde_json::from_str(&output).unwrap();
        assert_eq!(
            data["illustrativeTest"]["lower_bound_for_3_and_9"],
            json!([1, 4])
        );
        assert!(data.get("role").is_none() && data.get("wikipedia").is_none());
        assert!(data["question"].as_str().unwrap().contains("x < 3"));
    }

    #[test]
    fn web_data_is_bounded_and_checked() {
        let body =
            br#"{"query":{"pages":[{"title":"Hash table","extract":"Synthetic reference."}]}}"#;
        assert!(extract(body, "Other").is_none());
        assert!(extract(b"invalid", "Hash table").is_none());
        let result = enrich(r#"{"question":"Solve two sum"}"#, |topic| {
            extract(body, topic.article)
        })
        .unwrap();
        let data: Value = serde_json::from_str(&result).unwrap();
        assert_eq!(data["wikipedia"]["excerpt"], "Synthetic reference.");
        assert_eq!(
            data["illustrativeTest"]["zero_based_indices"],
            json!([0, 1])
        );
    }
}
