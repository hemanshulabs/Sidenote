export const WHATS_NEW_SEEN_KEY = 'sidenote.whatsNewSeen'

export type ReleaseHighlight = {
  id: string
  title: string
  summary: string
  description: string
}

export const RELEASE_HIGHLIGHTS: ReleaseHighlight[] = [
  {
    id: 'signin',
    title: 'Sign in with Google or GitHub',
    summary: 'Your browser brings you back to Sidenote',
    description:
      'Sign-in is now required to open the desktop workspace. Choose Google or GitHub in your browser. After approval, Sidenote opens automatically without a code to copy.',
  },
  {
    id: 'setup',
    title: 'Guided first launch',
    summary: 'Windows checks your device before installation',
    description:
      'New Windows workspaces guide you through system checks, local model installation and consent. Existing workspaces skip setup. On macOS and Linux, a short introduction covers meeting preparation.',
  },
  {
    id: 'account',
    title: 'Your account in the sidebar',
    summary: 'Account settings, feedback and sign-out',
    description:
      'Select your profile photo to change the theme, send feedback or sign out. Account settings lets you sign out on all devices. On Windows, local briefs stay with your Windows user account.',
  },
  {
    id: 'workspace',
    title: 'Smoother workspace controls',
    summary: 'Search, navigation and window controls',
    description:
      'Use Ctrl+B to expand or collapse the sidebar and Ctrl+F to search when it is open. The account menu stays anchored to your profile, and Windows controls now show when you can restore a maximized window.',
  },
]
