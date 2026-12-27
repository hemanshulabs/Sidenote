import { EyeOff, Lock, MicOff, ShieldCheck } from 'lucide-react'
import { Button } from './ui/button'
import type { NavTab } from './Sidebar'

export function SecondaryView({
  tab,
  onReturnHome,
}: {
  tab: Exclude<NavTab, 'home' | 'meetings' | 'preferences'>
  onReturnHome: () => void
}) {
  if (tab === 'shortcuts') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Keyboard shortcuts</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">
              On Windows, you can use the overlay shortcuts while you’re in another app. For other shortcuts, switch to Sidenote.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onReturnHome}>
            Back to Meetings
          </Button>
        </div>
        <div className="section-tray">
          <div className="section-head">
            <span>Shortcuts</span>
            <span className="tabular-nums">9</span>
          </div>
          <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
            {[
              ['Ctrl + Shift + F8', 'Switch to the overlay'],
              ['Ctrl + Shift + F9', 'Hide or show the overlay content'],
              ['Ctrl + Shift + F10 / F11', 'Scroll the overlay up or down'],
              ['Ctrl + B', 'Toggle sidebar'],
              ['Ctrl + F', 'Search meetings'],
              ['Ctrl + 1 / 2 / 3 / 4 / 5', 'Switch between Meetings, Audio sources, Shortcuts, Privacy and Preferences'],
              ['Tab / Shift + Tab', 'Move between controls'],
              ['Enter / Space', 'Activate the focused control'],
              ['Escape', 'Dismiss a dialog, cancel an edit or hide the overlay'],
            ].map(([keys, desc]) => (
              <div key={keys} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-hover)]">
                <span className="text-[12px] text-foreground/90">{desc}</span>
                <kbd className="rounded-[5px] border border-[var(--border-strong)] bg-secondary px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground">{keys}</kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Privacy &amp; safety</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            See when Sidenote listens, what it saves and how to check screen sharing.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onReturnHome}>
          Back to Meetings
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: MicOff, title: 'Meeting audio', body: 'Meetings capture selected app playback only. Test overlay can use a microphone you select and start.' },
          { icon: EyeOff, title: 'Screen sharing', body: 'Others may see the overlay. Test screen sharing with another participant before your interview.' },
          { icon: Lock, title: 'Local storage', body: 'The desktop app saves meeting details, resumes, agent profiles and preferences on this device. It doesn’t save audio, transcripts or answers.' },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="section-tray section-tray-interactive flex flex-col">
            <div className="section-head justify-start">
              <Icon size={14} className="shrink-0 text-muted-foreground" />
              <span className="text-foreground/90">{title}</span>
            </div>
            <div className="section-body flex-1 p-3.5">
              <p className="text-[11.5px] leading-5 text-muted-foreground">{body}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="section-tray">
        <div className="section-body flex items-center gap-2.5 px-3.5 py-3 text-[11.5px] text-muted-foreground">
          <ShieldCheck size={15} className="shrink-0 text-muted-foreground" />
          <span>Transcription runs locally. With your approval for a meeting, Groq receives questions, selected resume excerpts and a short role and job summary. Get permission before using assistance.</span>
        </div>
      </div>
    </div>
  )
}
