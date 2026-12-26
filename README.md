# Sidenote

Sidenote is an open-source, local-first desktop assistant for mock interviews and permitted live interviews where everyone agrees to transcription and AI assistance is allowed. It listens only to playback from a selected meeting window, detects spoken English questions locally, matches context from your prepared resume brief, and shows short draft answers in an adjustable desktop overlay.

**Current release · v0.5.1 ([Releases](https://github.com/hemanshulabs/Sidenote/releases)).** Native WASAPI audio capture, DPAPI workspace encryption, Windows Credential Manager key storage, and local Whisper.cpp/llama.cpp model setup target Windows 11 x64. Prebuilt macOS (`.dmg`) and Linux (`.deb`, `.AppImage`) installers package the desktop workspace. Live client compatibility and receiver-side screen-sharing checks remain open; see [ROADMAP.md](ROADMAP.md).

## Why Sidenote exists

Tools that stream raw microphone or full-system audio to remote servers take control of conversation data away from participants. Sidenote keeps audio, resume matching, and optional on-device inference local to your machine by default, captures only the selected meeting playback with your microphone off, stores keys in Windows Credential Manager only if you opt into Groq for a specific meeting, and leaves session audio, transcripts, and drafts out of persistent storage.

## Key capabilities

- **Scoped meeting audio (Windows):** Captures selected Chrome Meet window playback or `Zoom.exe` via WASAPI process-tree loopback with a live playback meter, explicit start/pause/stop controls, and no microphone capture during meetings.
- **Local speech & answers (Windows):** Downloads pinned SHA-256 packages (~570 MB total; manifest in [src-tauri/models.json](src-tauri/models.json)) for `Whisper.cpp` + `Silero VAD` question detection and `llama.cpp` + `Qwen2.5 0.5B Instruct` generation, or uses brief-only resume matching when local AI is unchecked.
- **Optional Groq Cloud AI (Windows):** Disabled by default and opted in per meeting (`Allow & activate`). Supports up to five organization keys stored in Windows Credential Manager with ordered fallback to Local AI and resume matching.
- **Focused live overlay (`Ctrl+Shift+F8..F11`):** Keeps capture, hide/show, and `End` controls accessible, adapts to display size, and collapses to a compact bar when hidden. Customize reading fonts, colors, opacity, and layout in **Preferences** with a live preview before activation.
- **Local SQLite workspace:** Saves meeting briefs, skills indexes, setup progress, and appearance preferences locally in `%LOCALAPPDATA%\app.sidenote.desktop\workspace.sqlite3` (protected with user-scoped Windows DPAPI); `Delete meeting` removes the brief and agent index while leaving your original TXT/PDF resume file intact.

## Quick start (Users)

Download the latest installer from [Releases](https://github.com/hemanshulabs/Sidenote/releases) or [sidenote-five-topaz.vercel.app](https://sidenote-five-topaz.vercel.app):

- **Windows 11 x64 (`.exe` NSIS installer):** Unsigned installer, so Windows SmartScreen may show an unknown-publisher prompt. Verify the SHA-256 hash against the matching `.sha256` file from the same release before running setup:
  ```powershell
  Get-FileHash -Algorithm SHA256 -LiteralPath ".\Sidenote_0.5.1_x64-setup.exe"
  ```
  In the development build, a new Windows workspace opens a compact system check. Select **Install models** to download the pinned speech and answer packages (~570 MB from GitHub and Hugging Face), then review the consent step to open Sidenote. Closing setup leaves the workspace unopened. An installation already started can continue in the background. Existing workspaces bypass setup and can retry missing packages from the app. Setup never starts audio or approves cloud processing. Installs from `v0.4.0+` check GitHub for updates and upgrade in-app after confirmation.
- **macOS (`.dmg` Apple Silicon / Intel) & Linux (`.deb` / `.AppImage`):** Open the disk image on macOS and drag Sidenote to Applications, or install `.deb` / mark `.AppImage` executable on Linux. Native audio capture and local model setup currently require Windows.

## Privacy & safe operation

- Audio buffers, detected questions, generated drafts, and per-meeting Cloud AI opt-in remain session-only in memory and clear on pause, stop, or ending a meeting.
- Always run **Test overlay** with synthetic data before sharing your screen, and confirm visibility with a second participant. OS content-protection flags alone cannot guarantee capture exclusion across every client and sharing mode.
- Small local models can invent facts; verify draft answers before speaking.

## Using Sidenote in a session

1. Open **New meeting**, enter role details and skills, and paste resume text or import a TXT/text-based PDF (up to 5 MB, 20 pages, 50,000 characters).
2. Open **Audio sources** (and launch **Open Meet** for a dedicated Chrome Meet profile if needed), review permissions, and select **Start capture** once playback audio is verified.
3. Open a prepared meeting under **Today**, inspect the matched skill excerpts, choose **Local AI** or **Cloud AI**, and select **Activate** (or run **Test overlay** first to verify layout and shortcuts).
4. Use `Ctrl+Shift+F8` to focus the overlay, `F9` to hide/show content, and `F10`/`F11` to scroll. Select **End** when finished to restore the main workspace, stop capture, clear transient session data, and move the meeting to **Past**.

**Microphone practice on Windows.** Stop any meeting capture, then open **Audio sources > Test overlay > Test microphone**. Select a recording device, choose the synthetic sample or a prepared test brief and select a provider. Local AI requires both downloaded models. Groq requires speech recognition, a saved key and explicit test approval. Start the microphone and ask an invented question. Watch the input meter and pause briefly for detection. Pause, stop, hide or end the test to stop listening. Testing does not mark a meeting complete. Only use synthetic material and obtain permission from anyone in earshot.

For optional Groq Cloud AI: save keys under **Preferences > Models** (create keys at `https://console.groq.com/keys`). Choose GPT-OSS 20B or 120B and explicitly allow Cloud AI for that meeting. Groq receives the current question, up to three selected resume excerpts, the role and a short job summary. Standalone code and comparison prompts omit brief fields. Audio stays local. Both providers can answer general questions outside the brief. The resume supports personal claims and the job description describes the target role. Verify drafts before using them.

### Windows intent worker for local development

This checkout can use the lab's combined V2 and Dictaria classifier. Building the worker requires the separate agent-system lab, its exported models and uv. From the repository root run:

~~~powershell
.\scripts\build-intent.ps1
npm run tauri -- build --debug --no-bundle --config src-tauri/tauri.intent.conf.json -- --locked
~~~

For development use npm run desktop. The local debug build resolves the worker in src-tauri/target/intent-build/out/intent. Keep this directory in place. The optional Tauri configuration copies the worker to the intent directory beside the executable for packaging. It adds approximately 246 MB. The lab assets are outside version control. Standard builds without the worker retain the original English question rules.

The classifier runs offline for the selected audio stream. It reads only the latest transcript and the previous completed utterance through a local pipe. A review or skip decision suppresses answer generation. If the worker is missing or stops responding, detection falls back to the original rules. This does not activate a cloud provider. Use synthetic inputs for testing.

## Meeting preparation in this checkout

Saving or editing a brief starts background indexing. **Processing** and a spinner appear while a local worker embeds the job details and available résumé passages. **Ready** means the current index is usable and the Windows workspace has acknowledged the save. Activation waits for that step. If indexing fails, open the card and choose **Retry indexing**. Existing briefs without a compatible index rebuild on startup. Finished meetings retain **Ended**.

The app embeds the question locally and combines cosine similarity with keyword matches for the active brief. Job requirements guide relevance. Only candidate evidence supports personal claims. Standalone code and table requests still omit the brief. A query-time encoder failure falls back to keyword retrieval. Windows stores the versioned vectors with the DPAPI-protected profile in SQLite. Browser previews keep them in memory. Deleting the meeting removes its index. The process does not train or fine-tune a model.

The first `npm run dev` or `npm run build` downloads and verifies the pinned [MiniLM ONNX model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and vocabulary. Run `npm run embeddings:setup` to prepare the assets ahead of time. The built app bundles the encoder and ONNX Runtime Web for offline use. No résumé, job text or question is used to download these files.

## Fast local interview answers

The overlay checks for a direct local answer before starting the model. Simple experience questions can use a matching action from the prepared résumé in first person. Twelve technical definitions and three narrowly specified Python tasks also have built-in answers. Extra constraints or missing matches go to the generator. Spoken local drafts use candidate-focused instructions for behavioral and approach questions. Review all drafts for accuracy. Cloud requests keep their existing priority when enabled.

### Public interview research

The Windows local generator includes [18 source-linked topics](src-tauri/src/answers/topics.json) for web development, infrastructure, React, databases and troubleshooting. Simple questions can use reviewed answers immediately. More specific questions can use the relevant reference during generation. The offline catalog ships with the app. This feature does not change Groq prompts or train model weights.

Run `npm run knowledge:refresh` from the Windows checkout before launching the app to search MDN for 11 public web topics. This free, optional command sends only fixed topic names. MDN also sees the connection's IP address. It accepts results from the catalog's exact documentation paths, retains prior entries on a failed lookup and atomically saves public summaries in `%LOCALAPPDATA%\app.sidenote.desktop\public-topics-v1.json`. The local model reads this file once per process and ignores summaries older than 30 days. Restart after refreshing or removing the file. No network search runs on the spoken-answer path. The separate optional coding lookup is described below.

### Remembering local context

**Short-term memory** keeps up to four completed local turns in the active overlay. A turn is eligible for three minutes. Say “Repeat that” to reuse the last local answer without generating another one. For a follow-up like “Why?” the model receives a bounded excerpt of the previous draft and its topic. “Back to SQL, why?” can select a recent matching topic. Previous drafts are conversation context only. They cannot establish personal experience. Pause, stop, hide or end the session to clear this context.

**Long-term memory** is optional. In **New meeting** or **Edit**, add verified project facts under **Local memory** below the résumé. Save one fact per line, ideally under 200 characters each. The desktop app stores these with the encrypted Windows brief and rebuilds the search index on reopening. Local AI can retrieve up to two matching notes for a personal question. Notes stay separate from the résumé excerpts sent to Groq. Clear the field and save to remove the notes, or delete the meeting. No live question or generated answer is automatically saved. Browser preview data clears on reload.

### Reusing local answers

After checking direct answers, the overlay can reuse a completed local model draft for the same request or a supported English paraphrase. For example, “How does garbage collection work?” and “Explain how garbage collection works” share an answer when the format and supporting brief excerpts match. The matcher uses local intent rules and a small set of technical synonyms. It requires no embedding service or additional model. Unknown phrasings generally require an exact match. Context-dependent follow-ups and time-sensitive phrases can bypass reuse.

Each overlay keeps up to 32 entries in memory. A draft is eligible for five minutes from generation. Pausing, stopping, hiding, ending, changing capture source or switching meeting or provider clears the cache. A gap between questions in the same live session preserves it. Cloud requests keep priority and cloud drafts never enter the semantic cache. Repeated drafts can repeat a model mistake. Check claims before using them.

## Local coding tools

Local code drafts use the first recognized algorithm in the question. Offline notes supply constraints, complexity and edge cases. Seven topics also include expected results computed from built-in examples. These tools never execute generated code. Unsupported questions continue through the usual model. Groq requests and other answer styles do not use the tools.

To enable free Wikipedia article lookup, launch the development app from PowerShell with these commands.

```powershell
$env:SIDENOTE_CODE_WIKIPEDIA = '1'
npm run desktop
```

Wikipedia sees your IP and a predefined article title for matching local coding requests, including local fallback after a cloud failure. The lookup sends no question text, brief or audio. It has a 1.5 second timeout and falls back to offline hints. Close the app and run `Remove-Item Env:SIDENOTE_CODE_WIKIPEDIA` before relaunching to disable it. No key is required.

## Running from source (Windows)

Prerequisites: **Node.js >= 22.13.0** (`24` in CI) with `npm`, **Rust** (stable MSVC target), **Visual Studio C++ Build Tools** with the Windows SDK, **WebView2 Runtime**, and **Microsoft Edge** (for browser tests).

```powershell
npm ci
npm run desktop
```

`npm run desktop` starts Vite on `http://127.0.0.1:1420` and opens the Tauri desktop window. Stop it before running browser-only preview mode (`npm run dev`) or web tests.

| Command | Purpose |
| --- | --- |
| `npm run check` | ESLint (`--max-warnings=0`), Vitest unit tests, TypeScript check, and Vite build |
| `npm run test:e2e` | Playwright suite in Edge on port `1421` against the built app |
| `npm run check:rust` | `cargo fmt --check`, Clippy (`-D warnings`), and locked Rust tests |
| `npm run speech:setup` / `speech:test` | Download pinned `Whisper.cpp` + `Silero VAD` assets and test synthetic speech recognition |
| `npm run answers:setup` / `answers:test` | Download pinned `llama.cpp` + `Qwen2.5 0.5B` assets and run synthetic inference tests |
| `npm run answers:benchmark` | Run the installed native answer generator on ten synthetic questions. Set `SIDENOTE_BENCH_MODEL_ONLY=1` to bypass retrieval, or `SIDENOTE_BENCH_RESEARCH=1` for four additional topic questions. |
| `npm --prefix web run dev` / `typecheck` | Run or type-check the landing and download website (`web/`) |
| `npm run desktop:build` | Build an unsigned Windows release executable and NSIS installer |
| `npm run version:sync -- X.Y.Z` | Update all five synchronized desktop version manifests on a release branch |

### Updater signing (release maintainers)

Automated Windows release builds expect a dedicated Tauri updater signing pair stored outside git: repository variable `SIDENOTE_UPDATER_PUBLIC_KEY` and protected production environment secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Stable release publishing signs the tested `.exe`, generates `latest.json`, and attaches platform installers and bare `.sha256` checksum files (see [.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Documentation & community

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Local setup, project structure, test commands, and PR requirements.
- **[ROADMAP.md](ROADMAP.md)** — Shipped baseline, open receiver/audio verification, and plans for local meeting preparation, question extraction, and answer generation.
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** — Community expectations and enforcement reporting.
- **[GitHub Issues](https://github.com/hemanshulabs/Sidenote/issues/new/choose)** — Report reproducible bugs or request scoped features. Beginners can check [`good first issue`](https://github.com/hemanshulabs/Sidenote/issues?q=is%3Aopen+label%3A%22good+first+issue%22) tasks.
- **[GitHub Discussions](https://github.com/hemanshulabs/Sidenote/discussions)** — Ask questions, share feedback, or propose ideas.
- **Security issues:** Do **not** file a public issue, pull request, or discussion. Contact [@hemanshulabs](https://github.com/hemanshulabs) privately or ask for a private channel before sharing sensitive details.

## License

Sidenote's source code is licensed under the [MIT License](LICENSE). Separately downloaded runtime and model packages listed in [src-tauri/models.json](src-tauri/models.json) (`whisper.cpp`, `Silero VAD`, `llama.cpp`, and `Qwen2.5-0.5B-Instruct`) remain under their own upstream licenses.
