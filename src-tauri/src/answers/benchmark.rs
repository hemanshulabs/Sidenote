use super::*;
use std::sync::OnceLock;

// Synthetic questions and transparent concept checks. No drafts in logs.
#[test]
#[ignore = "requires installed local model"]
fn interview_benchmark() {
    let model_only = std::env::var("SIDENOTE_BENCH_MODEL_ONLY").as_deref() == Ok("1");
    println!("model_only={model_only}");
    let regular = [
        (
            "dns",
            "How does DNS work?",
            "domain|name",
            "ip address|ip addresses",
        ),
        ("http", "What is HTTP?", "request", "response"),
        ("cors", "What is CORS?", "origin", "browser"),
        (
            "promise",
            "What is a JavaScript promise?",
            "asynchronous|async",
            "reject|fail",
        ),
        (
            "container",
            "What is a Docker container?",
            "isolat",
            "process",
        ),
        (
            "pod",
            "What is a Kubernetes pod?",
            "container",
            "network|ip",
        ),
        ("sql", "How have you used SQL?", "billing", "sql"),
        (
            "incident",
            "How would you investigate a slow API?",
            "latency|slow|time",
            "metric|log|trac",
        ),
        (
            "ownership",
            "Tell me about a time you solved a problem.",
            "billing",
            "sql|report",
        ),
        (
            "query",
            "How would you diagnose a slow SQL query?",
            "plan|explain",
            "scan|index",
        ),
    ];
    let research = [
        (
            "storage",
            "Does localStorage survive a browser restart?",
            "session|persist|restart|reopen",
            "origin|store|data",
        ),
        (
            "websocket",
            "What can a WebSocket do for a chat app?",
            "connection|bidirectional|two-way|both",
            "message|real-time|send",
        ),
        (
            "index",
            "Why choose IndexedDB for a large offline catalog?",
            "data|record",
            "index|structur|transaction",
        ),
        (
            "closure",
            "How does a JavaScript closure access outer variables?",
            "scope|lexical|environment",
            "function",
        ),
    ];
    let use_research = std::env::var("SIDENOTE_BENCH_RESEARCH").as_deref() == Ok("1");
    let cases = if use_research {
        &research[..]
    } else {
        &regular[..]
    };
    let mut times = Vec::new();
    let mut totals = Vec::new();
    let mut checks = 0;
    let mut intros = 0;
    for &(name, question, a, b) in cases {
        let mut input = serde_json::json!({"question":question,"role":"Engineer","jobRequirements":"","candidateFacts":[]});
        if matches!(name, "sql" | "ownership") {
            input["candidateFacts"] = serde_json::json!([
                "Replaced manual billing reports with automated SQL pipelines."
            ]);
        }
        if use_research {
            assert!(matches!(
                knowledge::lookup(&input.to_string()),
                Some(knowledge::Match::Context(_))
            ));
        }
        let start = Instant::now();
        let first = Arc::new(OnceLock::new());
        let stamp = first.clone();
        let run = if model_only { infer } else { generate };
        let answer = run(
            input.to_string(),
            Style::Spoken,
            || true,
            move |_| {
                stamp.get_or_init(|| start.elapsed().as_micros());
                true
            },
        )
        .expect("local generation failed")
        .to_lowercase();
        let total = start.elapsed().as_micros();
        let ttft = *first.get().expect("missing stream");
        times.push(ttft);
        totals.push(total);
        let concepts = [a, b]
            .iter()
            .all(|s| s.split('|').any(|term| answer.contains(term)));
        let intro = [
            "as a candidate",
            "as the candidate",
            "as an ai",
            "as a job candidate",
            "as an interviewee",
        ]
        .iter()
        .any(|s| answer.contains(s));
        checks += usize::from(concepts);
        intros += usize::from(intro);
        println!(
            "case={name} first_us={ttft} total_us={total} concepts={concepts} role_label={intro}"
        );
    }
    times.sort_unstable();
    totals.sort_unstable();
    let mid = times.len() / 2;
    println!("cases={} checks={checks} labels={intros} median_first_us={} median_total_us={} max_total_us={}", times.len(), (times[mid-1]+times[mid])/2, (totals[mid-1]+totals[mid])/2, totals[totals.len()-1]);
}
