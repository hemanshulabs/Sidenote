# Roadmap

This roadmap tracks what Sidenote ships today in `v0.5.1` and the open verification, pipeline, and platform work ahead.

## Implemented Baseline (v0.5.1)

- **Workspace & storage:** Tauri 2 + React 19 desktop app with local SQLite workspace (`meetings`, `agents`, `preferences`) protected on Windows by user-scoped DPAPI (`Delete meeting` removes brief/profile while keeping the original resume file intact).
- **Audio isolation (Windows):** WASAPI process-tree loopback capture targeting dedicated Chrome Meet windows or `Zoom.exe` with capture state phases, live level meter, pause/resume validation, and zero microphone capture.
- **Local speech & answers (Windows):** Pinned SHA-256 downloads in [src-tauri/models.json](src-tauri/models.json) for `Whisper.cpp` (`ggml-tiny.en.bin`) + Silero VAD and `llama.cpp` (`Qwen2.5-0.5B-Instruct`), plus brief-only resume skill/excerpt matching when local AI is unchecked.
- **Optional Cloud AI (Windows):** Explicit per-meeting opt-in for Groq (`GPT-OSS 20B`) with up to five keys stored in Windows Credential Manager, ordered failover on rate limit or rejection, and fallback to local inference/matching.
- **Overlay & preflight:** Focused live overlay keeping capture, hide/show, and `End` controls visible, adapting to display bounds, and collapsing to a compact bar when hidden (`Ctrl+Shift+F8..F11`). Appearance settings live in **Preferences** with a matching preview.
- **Updates, feedback & multi-OS builds:** Signed Tauri updater checks (`v0.4.0+`), What's new release highlights, feedback routing to GitHub Issues/Discussions via `worker/feedback/`, and GitHub Release installers for Windows (`.exe`), macOS (`.dmg`), and Linux (`.deb`, `.AppImage`).

## Near-Term Verification & Bug Fixes

Items required to validate real-world behavior beyond synthetic tests:

- **Receiver-side sharing checks:** Test with an independent second participant across Meet in Chrome (browser tab, application window, entire display) and Zoom desktop (application window, entire display), repeating after display changes, DPI scaling shifts, and window recreation. Keep the overlay hidden if a sharing configuration fails exclusion.
- **Audio isolation & clean-install testing:** Verify simultaneous unrelated audio sources alongside microphone isolation in multi-speaker calls, and test clean-laptop installation plus in-app Windows updates end-to-end.
- **Open bug backlog:** Resolve tracked issues across UI state preservation (`#17`, `#18`, `#24`), speech worker recovery and stale question cleanup (`#15`, `#21`, `#22`), multiline IPC handling (`#23`), workspace ID validation (`#16`), and cloud key rotation tests (`#14`), prioritizing [`good first issue`](https://github.com/hemanshulabs/Sidenote/issues?q=is%3Aopen+label%3A%22good+first+issue%22) items.

## Local Meeting Preparation, Speech & Answers

Planned improvements for accuracy and latency using local-first execution:

1. **Synthetic evaluation baseline:** Build a versioned set of interview questions, non-questions, interruptions, and follow-ups, targeting `>= 90%` question detection (`<= 1` false prompt per 20 non-questions) and `<= 3s` p95 time to first useful draft after speech ends.
2. **Dedicated question gate:** Evaluate a lightweight local classifier (`question`, `not_question`, `uncertain`) to reduce heuristic false triggers while keeping uncertain segments editable and preventing any tool execution or network access from transcript text.
3. **Meeting-preparation agent:** Build structured context after a brief is saved and index the uploaded résumé in a local vector database. Retrieve supporting excerpts only from the active meeting when a question is accepted.
4. **Larger local answer model & optional tuning:** Benchmark 7–8B local models and use the prepared context and retrieved résumé excerpts to ground personal claims in candidate-supplied facts.
5. **Resumable model packaging:** Keep model weights separate from the app binary with SHA-256 verification and safe fallback if a larger model is missing or slow.

## Platform, Distribution & Security Hardening

- **Windows code signing:** Replace unsigned Windows NSIS installers once signing certificates are configured (SmartScreen warning notice applies until then).
- **Cross-platform parity:** Evaluate native audio capture, secret keychain storage, and global shortcut support for macOS and Linux beyond packaged workspace builds.
- **Governance & redistribution checks:** Enable verified private vulnerability reporting on GitHub and record third-party model/dependency license compliance before wider public distribution.

Have a suggestion for the roadmap? Start a thread in [GitHub Discussions (Ideas)](https://github.com/hemanshulabs/Sidenote/discussions/new?category=ideas).
