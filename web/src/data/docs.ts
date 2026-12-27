import { repoUrl } from './sidenote'

export type DocSection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
}

export type DocArticle = {
  slug: string
  category: 'Setup' | 'Architecture' | 'Safety'
  readTime: string
  appliesTo: string
  updatedLabel: string
  image: string
  title: string
  summary: string
  lead: string
  sourceLabel: string
  sourceUrl: string
  sections: DocSection[]
}

export const docArticles: DocArticle[] = [
  {
    slug: 'local-models',
    category: 'Setup',
    readTime: '3 min read',
    appliesTo: 'Windows 11 x64',
    updatedLabel: 'v0.5.1 docs',
    image: '/notes-1.png',
    title: 'How local models install and stay offline',
    summary:
      'Sidenote downloads pinned Whisper.cpp, Silero VAD, and Qwen 2.5 0.5B packages once (~570 MB) and runs inference on your device.',
    lead:
      'On Windows, Sidenote runs speech recognition, question detection, and optional answer drafting locally by default. No account or API key is required for the offline workflow, and audio never leaves your machine.',
    sourceLabel: 'View README quick start',
    sourceUrl: `${repoUrl}#quick-start-users`,
    sections: [
      {
        heading: 'First-launch system check',
        paragraphs: [
          'A fresh Windows workspace opens a compact check that inspects processor configuration, installed memory, and writable model storage. Closing setup leaves the workspace unopened.',
          'Select Install models to begin downloading the pinned speech and answer packages (~570 MB total) from GitHub and Hugging Face. Existing workspaces bypass first-launch setup and can retry missing packages inside the app.',
        ],
        bullets: [
          'Speech recognition: Whisper.cpp (English tiny) and Silero VAD.',
          'Local answer drafting: llama.cpp with Qwen 2.5 0.5B Instruct.',
          'Resume indexing: Bundled MiniLM ONNX encoder runs offline in a local worker.',
        ],
      },
      {
        heading: 'Verified downloads and local storage',
        paragraphs: [
          'Every runtime and model package is pinned against a SHA-256 manifest in src-tauri/models.json. Already-installed packages are reused so retries stay fast.',
          'Briefs, skill indexes, setup progress, and overlay appearance preferences are saved locally in workspace.sqlite3 protected with user-scoped Windows DPAPI encryption. Audio buffers, transcripts, and draft answers remain session-only in memory.',
        ],
      },
      {
        heading: 'Use without local AI',
        paragraphs: [
          'You can prepare meetings while model downloads continue in the background. When Local AI is unchecked or still installing, Sidenote falls back to brief-only resume matching using your uploaded TXT or PDF file.',
        ],
      },
    ],
  },
  {
    slug: 'ai-routing',
    category: 'Architecture',
    readTime: '3 min read',
    appliesTo: 'Local & optional Groq',
    updatedLabel: 'v0.5.1 docs',
    image: '/notes-2.png',
    title: 'How questions route between local and Groq',
    summary:
      'Brief matches run first, then on-device generation. Optional Groq receives only the question and selected excerpts after explicit approval.',
    lead:
      'Sidenote treats every meeting’s provider choice as explicit. You choose Local AI or Cloud AI when activating the overlay, and remote requests stay disabled unless you approve them for that session.',
    sourceLabel: 'View architecture notes',
    sourceUrl: `${repoUrl}/blob/main/docs/ARCHITECTURE.md`,
    sections: [
      {
        heading: 'Start with local brief retrieval',
        paragraphs: [
          'Saving or editing a meeting brief embeds the job details and uploaded resume passages locally with the bundled MiniLM encoder. When a question is detected, Sidenote combines cosine similarity with keyword matches for the active brief.',
          'Standalone code and comparison requests omit personal brief fields. If the query encoder fails, retrieval falls back cleanly to keyword matching without switching to a cloud provider.',
        ],
      },
      {
        heading: 'Direct answers and local fallback',
        paragraphs: [
          'Before starting a model, the overlay checks direct local answers, simple first-person resume evidence matches, and its short-term session cache (up to 32 local drafts kept in memory for five minutes).',
          'If a question needs generation and Local AI is active, llama.cpp streams the draft on-device using Qwen 2.5 0.5B Instruct.',
        ],
      },
      {
        heading: 'Optional per-meeting Groq Cloud AI',
        paragraphs: [
          'Groq is disabled by default. To use it, save up to five organization keys in Preferences under Models — keys stay in Windows Credential Manager and never enter browser storage or the repository.',
        ],
        bullets: [
          'Requires explicit Allow & activate consent for each meeting.',
          'Sends only the current question, up to three selected excerpts, role, and a short job summary.',
          'Audio stays local at all times; rate-limited or rejected keys fall back in order to Local AI and resume matching.',
        ],
      },
    ],
  },
  {
    slug: 'screen-share-check',
    category: 'Safety',
    readTime: '2 min read',
    appliesTo: 'Google Meet & Zoom',
    updatedLabel: 'v0.5.1 docs',
    image: '/notes-3.png',
    title: 'Check screen-share visibility before your call',
    summary:
      'OS content protection cannot guarantee exclusion across every client. Test the sample overlay with another participant before sharing.',
    lead:
      'Use Sidenote only for mock interviews and permitted sessions where everyone agrees to transcription and AI assistance is allowed. Before joining a real call, verify both audio boundaries and overlay visibility with synthetic data.',
    sourceLabel: 'View test plan',
    sourceUrl: `${repoUrl}/blob/main/docs/TESTING.md`,
    sections: [
      {
        heading: 'Why receiver-side verification matters',
        paragraphs: [
          'Operating system content-protection flags behave differently across meeting clients, GPU drivers, browsers, and capture modes (entire screen vs window vs tab). No desktop app can promise universal capture exclusion.',
          'Always test visibility from a second participant’s view and re-check after moving monitors or recreating the overlay window.',
        ],
      },
      {
        heading: 'Run Test overlay with synthetic text',
        paragraphs: [
          'Open Audio sources and select Test overlay before your session. Confirm the layout, reading size, and global shortcuts while keeping your real brief out of the test.',
        ],
        bullets: [
          'Ctrl + Shift + F8 focuses the overlay window.',
          'Ctrl + Shift + F9 hides or shows overlay content immediately.',
          'Ctrl + Shift + F10 / F11 scrolls the draft up or down.',
        ],
      },
      {
        heading: 'Scoped audio and clean exit',
        paragraphs: [
          'Meetings capture playback from the single Chrome Meet window or Zoom process you select, with your microphone off. Selecting End stops capture, restores the main workspace, clears transient audio and drafts from memory, and moves the meeting to Past.',
        ],
      },
    ],
  },
]

export const docCategories = ['All', 'Setup', 'Architecture', 'Safety'] as const
