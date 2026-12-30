<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/light-img.png">
  <img src="assets/dark-img.png" width="72" alt="">
</picture>

# Sidenote

**A local-first interview assistant that turns spoken questions into draft answers based on your experience.**

<table align="center">
<thead><tr><th>Windows 11</th><th>macOS</th><th>Linux</th></tr></thead>
<tbody><tr>
<td align="center" width="293"><a href="https://github.com/hemanshulabs/Sidenote/releases/download/v0.6.1/Sidenote_0.6.1_x64-setup.exe"><strong>x64 (.exe)</strong></a><br><sub>Preparation and live overlay</sub></td>
<td align="center" width="293"><a href="https://github.com/hemanshulabs/Sidenote/releases/download/v0.6.1/Sidenote_0.6.1_aarch64.dmg"><strong>Apple silicon (.dmg)</strong></a><br><a href="https://github.com/hemanshulabs/Sidenote/releases/download/v0.6.1/Sidenote_0.6.1_x64.dmg"><strong>Intel (.dmg)</strong></a><br><sub>Meeting preparation</sub></td>
<td align="center" width="293"><a href="https://github.com/hemanshulabs/Sidenote/releases/download/v0.6.1/Sidenote_0.6.1_amd64.AppImage"><strong>x64 (.AppImage)</strong></a><br><a href="https://github.com/hemanshulabs/Sidenote/releases/download/v0.6.1/Sidenote_0.6.1_amd64.deb"><strong>x64 (.deb)</strong></a><br><sub>Meeting preparation</sub></td>
</tr></tbody>
</table>

<sub>Download Sidenote v0.6.1 · <a href="https://github.com/hemanshulabs/Sidenote/releases/tag/v0.6.1">SHA-256 checksums</a> · <a href="https://github.com/hemanshulabs/Sidenote/releases/latest">Latest release</a></sub>

<img src="public/overlay-component.png" width="880" alt="Sidenote overlay showing a practice question, a suggested answer and controls to hide or end the session">

<sub>Windows overlay preview with a sample question and answer</sub>

</div>

Imagine a mock interviewer asks **“How did you speed up that search page?”** You remember the project, but the details are buried in your résumé. Sidenote looks for relevant passages and drafts a response in the overlay. You can glance at the draft, check the details and answer in your own words.

On Windows, speech recognition and answer generation can both run on your computer. No provider key is required for Local AI. Use Sidenote for practice or in interviews where everyone has agreed to transcription and AI assistance.

<details>
<summary>Verify the Windows installer</summary>

The Windows installer is unsigned, so SmartScreen may show an unknown publisher. Run this command from your downloads folder using the filename for your release. Compare the result with the matching `.sha256` file before installing.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ".\Sidenote_0.6.1_x64-setup.exe"
```

</details>

## Your first session

1. **Sign in.** Select **Log in** and approve Google or GitHub sign-in in your browser. Return to Sidenote. On Windows, review the system checks and select **Install models**.
2. **Prepare a brief.** Open **New meeting**, enter the role and skills, and optionally import a TXT or text-based PDF résumé (up to 5 MB, 20 pages and 50,000 characters). Review the matched passages before you start.
3. **Choose what Sidenote hears.** On Windows, open **Audio sources**. Use **Open Meet** for a dedicated Chrome profile or select Zoom playback. Confirm permission and select **Start capture**. The microphone stays off.
4. **Open the overlay.** Choose the meeting under **Today**, select **Local AI** and click **Activate**. Select **End** to return to the workspace.

> [!TIP]
> **Practicing alone?** Stop meeting capture and open **Audio sources → Test overlay → Test microphone**. Choose a recording device, the synthetic sample and Local AI. Start the microphone, ask an invented question and pause. Ending the test stops listening and leaves the meeting available for later.

### Overlay controls

Set the font, colors, opacity and layout in **Preferences**. Hiding the content collapses the overlay to a compact bar. Use **Pause** or **Stop** to interrupt capture.

| Action | Keyboard shortcut |
| :--- | :--- |
| Focus the overlay | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F8</kbd> |
| Hide or show content | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F9</kbd> |
| Scroll up | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F10</kbd> |
| Scroll down | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F11</kbd> |

**Before sharing your screen**, run **Test overlay** with sample content and ask another participant what they see. Capture exclusion varies by app and operating system.

## Models

| Feature | Local AI | Cloud AI |
| :--- | :--- | :--- |
| **Speech recognition** | Whisper tiny.en on device | Whisper tiny.en on device |
| **Answer generation** | Qwen2.5 0.5B Instruct via llama.cpp | GPT-OSS 20B or 120B via Groq |
| **Setup** | Download the [pinned packages](src-tauri/models.json) | Save your own Groq key and approve each meeting |
| **Connectivity** | Inference works offline after setup | Internet required for answers |
| **Cost** | No inference fees | Provider rates and quotas apply |

Sign-in and initial model downloads require internet access. On Windows, open **Settings → Models** to check installation status. Choose **Open folder** beside an installed package to inspect its files.

<details>
<summary>Enable Groq and review what leaves your device</summary>

Go to **Settings → Models → Add key**. Choose **Create key**, enter the key and select **Save key**. Windows Credential Manager stores the key. Choose **Cloud AI** for a meeting, review the disclosure and select **Allow &amp; activate**.

Groq can receive the current question, up to three selected résumé excerpts, the role and a short job summary. Standalone code and comparison prompts omit the brief fields. Audio stays on your computer.

</details>

## How it works

```mermaid
flowchart TD
    A[Selected meeting playback] --> B[Local speech detection and transcription]
    B --> C[Question detection]
    C --> D[Select relevant context]
    E[Local meeting brief] --> D
    D --> F{Answer mode}
    F -->|Local| G[On-device draft]
    F -->|Explicit approval| H[Groq draft]
    G --> I[Answer overlay]
    H --> I
```

The Windows app uses WASAPI to capture playback from the selected process tree. Silero detects speech and whisper.cpp transcribes it. Sidenote checks for a question and uses the meeting brief to find relevant experience. A direct résumé match can supply an answer without waiting for model generation.

The SQLite workspace keeps your briefs, indexes and preferences between sessions. Session audio, transcripts and drafts stay out of persistent storage. Review suggested answers carefully, especially claims about your work.

[Local answer generation](docs/DESKTOP.md#fast-local-interview-answers)

## Benchmarks

**How long until an answer appears?** In one synthetic pipeline run, the first 12 bytes of generated output were available after **2.36 seconds**. The table shows elapsed time from the start of that same run.

| Milestone | Elapsed |
| --- | ---: |
| Transcript available | **924 ms** |
| At least 12 output bytes available | **2.36 s** |
| Draft complete | **6.04 s** |

The test excluded live capture, detecting when the speaker finished and drawing the overlay. A single run cannot establish typical interview latency or answer accuracy.

<details>
<summary>How fast is a direct résumé match?</summary>

A separate Vitest test repeated one synthetic question 500 times against a prebuilt brief. Input preparation, style selection and direct answer lookup together took **0.026 ms median** and **0.074 ms at the 95th percentile**. This test excluded audio, model generation and rendering.

</details>

[Native benchmark commands](docs/DESKTOP.md#running-from-source-windows)

## Build from source

On Windows, install Node.js 22.13 or newer, stable Rust for MSVC, Visual Studio C++ Build Tools with the Windows SDK, and WebView2. Configure the [sign-in service](docs/DESKTOP.md#desktop-sign-in-setup) first. The desktop needs its public origin to open the workspace.

```powershell
npm ci
$env:SIDENOTE_AUTH_ORIGIN = 'https://login.example.invalid' # Replace with your service origin
npm run desktop
```

[Desktop development guide](docs/DESKTOP.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md)

## Documentation & community

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Local setup, project structure, test commands, and PR requirements.
- **[ROADMAP.md](ROADMAP.md)** — Shipped baseline, open receiver/audio verification, and plans for local meeting preparation, question extraction, and answer generation.
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** — Community expectations and enforcement reporting.
- **[GitHub Issues](https://github.com/hemanshulabs/Sidenote/issues/new/choose)** — Report reproducible bugs or request scoped features. Beginners can check [`good first issue`](https://github.com/hemanshulabs/Sidenote/issues?q=is%3Aopen+label%3A%22good+first+issue%22) tasks.
- **[GitHub Discussions](https://github.com/hemanshulabs/Sidenote/discussions)** — Ask questions, share feedback, or propose ideas.
- **Security issues:** Do **not** file a public issue, pull request, or discussion. Contact [@hemanshulabs](https://github.com/hemanshulabs) privately or ask for a private channel before sharing sensitive details.

## License

Sidenote's source code is licensed under the [MIT License](LICENSE). Separately downloaded runtime and model packages listed in [src-tauri/models.json](src-tauri/models.json) (`whisper.cpp`, `Silero VAD`, `llama.cpp`, and `Qwen2.5-0.5B-Instruct`) remain under their own upstream licenses.
