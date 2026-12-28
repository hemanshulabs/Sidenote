export const releaseUrl = 'https://github.com/hemanshulabs/sidenote/releases'
export const repoUrl = 'https://github.com/hemanshulabs/sidenote'

export const landingFaq = [
  {
    q: 'Does Sidenote capture my microphone?',
    a: 'No. During meetings, Sidenote captures only playback from the meeting window you select (Chrome Meet or Zoom). A microphone is used only if you explicitly open Test microphone to practice with synthetic input.',
  },
  {
    q: 'Do I need an account or API key to use Sidenote?',
    a: 'Starting with v0.6.0, sign in with Google or GitHub to open the desktop workspace. Your browser returns you to Sidenote automatically. Only optional Groq Cloud AI requires your own API key.',
  },
  {
    q: 'Which platforms are supported?',
    a: 'Windows 11 x64 includes native WASAPI audio capture, DPAPI-encrypted SQLite storage, Credential Manager key storage, and local Whisper.cpp/llama.cpp setup. Prebuilt macOS (.dmg) and Linux (.deb, .AppImage) installers package the workspace.',
  },
  {
    q: 'Can other participants see the overlay when I share my screen?',
    a: 'OS content-protection flags alone cannot guarantee exclusion across every meeting client and sharing mode. Always run Test overlay and verify visibility with another participant before a real session.',
  },
] as const
