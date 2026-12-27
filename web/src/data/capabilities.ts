export type CapabilitySection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
  keys?: Array<{ combo: string; action: string }>
}

export type Capability = {
  slug: string
  num: string
  title: string
  description: string
  metaTop: string
  metaBottom: string
  specs: Array<{ label: string; value: string }>
  lead: string
  relatedDocSlug?: { slug: string; label: string }
  sections: CapabilitySection[]
}

export const capabilities: Capability[] = [
  {
    slug: 'english-transcription',
    num: '01',
    title: 'English transcription',
    description: 'Listens to selected Chrome Meet playback or Zoom audio while your microphone stays off.',
    metaTop: 'Windows · WASAPI',
    metaBottom: 'Mic stays off',
    specs: [
      { label: 'Platform', value: 'Windows 11 x64' },
      { label: 'Capture API', value: 'WASAPI loopback' },
      { label: 'Models', value: 'Whisper.cpp + Silero VAD' },
      { label: 'Microphone', value: 'Off in live meetings' },
    ],
    lead:
      'Instead of recording your entire system mix or listening to your microphone, Sidenote attaches only to the single meeting window you pick in Audio sources. Capture starts on your click and stops immediately on pause, stop, or End.',
    relatedDocSlug: { slug: 'local-models', label: 'How local models install and stay offline' },
    sections: [
      {
        heading: 'Scoped process-tree capture',
        paragraphs: [
          'Open a dedicated Chrome window for Google Meet (via Open Meet) or launch Zoom. Sidenote lists only those matching processes with a live playback meter so you can confirm audio before starting capture.',
        ],
        bullets: [
          'Other browser tabs, music players, and system audio outside the selected process remain uncaptured.',
          'Your microphone stays off during live meetings; microphone practice is isolated inside Test overlay.',
          'Audio buffers stay session-only in memory and clear as soon as capture stops.',
        ],
      },
      {
        heading: 'Offline English question detection',
        paragraphs: [
          'When installed, pinned Whisper.cpp (English tiny) and Silero VAD packages transcribe the selected playback stream locally and detect spoken English questions without uploading audio to a remote server.',
          'All speech packages are downloaded once (~570 MB combined with the local answer model) and verified against SHA-256 checksums before use.',
        ],
      },
    ],
  },
  {
    slug: 'resume-context',
    num: '02',
    title: 'Resume context',
    description: 'Import TXT or text-based PDF resumes and match required skills against your brief locally.',
    metaTop: 'PDF & TXT',
    metaBottom: 'Up to 5 MB',
    specs: [
      { label: 'Formats', value: 'TXT, text-based PDF' },
      { label: 'Limits', value: '5 MB · 20 pages · 50k chars' },
      { label: 'Encoder', value: 'MiniLM ONNX (local)' },
      { label: 'Storage', value: 'DPAPI SQLite (Windows)' },
    ],
    lead:
      'Every meeting brief pairs a target role, job description, and required skill list with your uploaded resume. Sidenote extracts and embeds the text in a local worker so retrieval happens right on your device.',
    relatedDocSlug: { slug: 'ai-routing', label: 'How questions route between local and Groq' },
    sections: [
      {
        heading: 'Private file import',
        paragraphs: [
          'Drop a TXT or text-based PDF file directly into New meeting or Edit meeting. Only the file status and filename appear in the form — raw resume content stays tucked away until you replace or remove the file.',
          'Deleting a meeting removes both its saved brief and its local vector index while leaving your original resume file untouched on disk.',
        ],
      },
      {
        heading: 'Hybrid local retrieval',
        paragraphs: [
          'When a question arrives, Sidenote embeds the prompt locally and combines cosine similarity with keyword matching for the active brief. Required skills guide relevance while only candidate evidence supports personal claims.',
        ],
        bullets: [
          'Optional Local memory facts let you save verified project outcomes per brief for Local AI.',
          'Standalone coding and comparison prompts omit personal brief fields.',
          'If the local query encoder fails, retrieval falls back cleanly to keyword matching.',
        ],
      },
    ],
  },
  {
    slug: 'local-or-cloud-ai',
    num: '03',
    title: 'Local or Cloud AI',
    description: 'Run Qwen 2.5 0.5B on-device by default, or opt into Groq per meeting with your own keys.',
    metaTop: 'Qwen 2.5 0.5B',
    metaBottom: 'Optional Groq',
    specs: [
      { label: 'Default', value: 'Local AI (on device)' },
      { label: 'Local model', value: 'Qwen 2.5 0.5B Instruct' },
      { label: 'Optional cloud', value: 'Groq (GPT-OSS 20B / 120B)' },
      { label: 'Key storage', value: 'Windows Credential Manager' },
    ],
    lead:
      'Provider choice is explicit for every single meeting. Activate locally to keep everything on your machine, or opt into Groq Cloud AI with your own API key when you want larger remote models for a permitted session.',
    relatedDocSlug: { slug: 'ai-routing', label: 'How questions route between local and Groq' },
    sections: [
      {
        heading: 'On-device answers first',
        paragraphs: [
          'Before invoking a language model, the overlay checks direct local brief matches, short built-in definitions, and an in-memory semantic cache (up to 32 local drafts kept for five minutes).',
          'For open-ended questions, llama.cpp streams concise answers locally using Qwen 2.5 0.5B Instruct. Small local models can invent facts, so always review drafts before speaking.',
        ],
      },
      {
        heading: 'Explicit per-meeting Groq opt-in',
        paragraphs: [
          'Cloud AI stays disabled by default and requires selecting Allow & activate for that specific meeting. You can save up to five organization keys under Preferences → Models.',
        ],
        bullets: [
          'Keys stay in Windows Credential Manager — never in the repository, UI bundle, or browser storage.',
          'Groq receives only the current question, up to three selected excerpts, role, and a short summary.',
          'Rate-limited or rejected keys fall back in order to remaining keys, Local AI, and resume matching.',
        ],
      },
    ],
  },
  {
    slug: 'adjustable-overlay',
    num: '04',
    title: 'Adjustable overlay',
    description: 'Tune fonts, colors, opacity, width, and answer-only reading mode before you join a call.',
    metaTop: 'Live preview',
    metaBottom: 'Answer only mode',
    specs: [
      { label: 'Reading mode', value: 'Question + Answer or Answer only' },
      { label: 'Themes', value: 'Graphite, Paper, Midnight, Forest' },
      { label: 'Layout', value: 'Width, height, padding, opacity' },
      { label: 'Persistence', value: 'Saved locally in Preferences' },
    ],
    lead:
      'Customize how drafts look before you ever activate a session. Preferences → Overlay gives you a live reading preview so the overlay stays calm, compact, and effortless to scan during a conversation.',
    sections: [
      {
        heading: 'Reading comfort controls',
        paragraphs: [
          'Switch between bundled reading fonts, adjust answer text size and weight, tune line height, or turn on Answer only mode to cut visual noise down to the core response.',
        ],
        bullets: [
          'Four preset palettes (Graphite, Paper, Midnight, Forest) plus custom color pickers.',
          'Adjustable background opacity, border visibility, corner radius, and maximum height.',
          'Reset restores defaults anytime with a single click.',
        ],
      },
      {
        heading: 'Minimal footprint during calls',
        paragraphs: [
          'Editing and settings stay out of the live overlay window. When hidden, it collapses to a compact bar so capture, show, and End controls stay within reach without obstructing your meeting.',
        ],
      },
    ],
  },
  {
    slug: 'keyboard-shortcuts',
    num: '05',
    title: 'Keyboard shortcuts',
    description: 'Focus, hide, or scroll the overlay instantly without switching away from the meeting.',
    metaTop: 'Global hotkeys',
    metaBottom: 'Ctrl + Shift + F8–F11',
    specs: [
      { label: 'Scope', value: 'Session-only on Windows' },
      { label: 'Overlay keys', value: 'Ctrl + Shift + F8..F11' },
      { label: 'Workspace nav', value: 'Ctrl + 1–5, B, F' },
      { label: 'Dismiss', value: 'Escape' },
    ],
    lead:
      'During a live session, Windows registers session-scoped global shortcuts so you can focus, hide, or scroll the overlay directly from your meeting window — and unregisters them automatically when you select End.',
    sections: [
      {
        heading: 'Complete shortcut reference',
        paragraphs: [
          'Overlay shortcuts work while another app has focus on Windows. Workspace navigation shortcuts apply when Sidenote is active.',
        ],
        keys: [
          { combo: 'Ctrl + Shift + F8', action: 'Focus the overlay window' },
          { combo: 'Ctrl + Shift + F9', action: 'Hide or show overlay content' },
          { combo: 'Ctrl + Shift + F10 / F11', action: 'Scroll the overlay up or down' },
          { combo: 'Ctrl + B', action: 'Toggle the navigation sidebar' },
          { combo: 'Ctrl + F', action: 'Search prepared meetings' },
          { combo: 'Ctrl + 1 – 5', action: 'Switch between Meetings, Audio sources, Shortcuts, Privacy, and Preferences' },
          { combo: 'Escape', action: 'Dismiss a dialog, cancel an edit, or hide the overlay' },
        ],
      },
    ],
  },
  {
    slug: 'screen-share-check',
    num: '06',
    title: 'Screen-share check',
    description: 'Test the sample overlay with another participant before sharing to verify visibility.',
    metaTop: 'Synthetic demo',
    metaBottom: 'Before you share',
    specs: [
      { label: 'Input data', value: 'Synthetic sample only' },
      { label: 'Location', value: 'Audio sources → Test overlay' },
      { label: 'Guarantee', value: 'Verify on receiver side' },
      { label: 'Mic practice', value: 'Explicit opt-in only' },
    ],
    lead:
      'Content-protection flags alone cannot guarantee capture exclusion across every OS, GPU driver, meeting client, and screen-sharing mode. Sidenote builds a dedicated Test overlay workflow right into Audio sources so you can check visibility first.',
    relatedDocSlug: { slug: 'screen-share-check', label: 'Check screen-share visibility before your call' },
    sections: [
      {
        heading: 'How to run a receiver-side check',
        paragraphs: [
          'Launch Test overlay before any real meeting. It reuses the exact same overlay window and shortcuts as a live session while keeping real meeting briefs, transcripts, and credentials out of the test.',
        ],
        bullets: [
          'Share your screen in a test call and ask another participant what they see.',
          'Re-test whenever you move the overlay to another monitor or change sharing mode (window vs entire screen).',
          'If the overlay appears in the shared stream, keep it hidden during sharing.',
        ],
      },
      {
        heading: 'Optional microphone practice',
        paragraphs: [
          'When no meeting capture is running, Test overlay also lets you select a microphone device and ask invented questions against a synthetic sample or test brief. Pause, stop, hide, or end the test to stop listening immediately.',
        ],
      },
    ],
  },
]
