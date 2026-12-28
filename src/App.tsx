import { useAccount } from '@/lib/account'
import { preferences, updatePreferences, useStorage } from '@/lib/storage'
import { APP_VERSION, getRuntimeInfo } from '@/lib/runtime'
import { isTauri } from '@tauri-apps/api/core'
import { CalendarDays, FileText, Headphones, Menu, Moon, Plus, Settings, Sun, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { About } from '@/components/About'
import { AccountButton } from '@/components/AccountButton'
import { AccountDialog } from '@/components/AccountDialog'
import { FeedbackDialog } from '@/components/FeedbackDialog'
import { NewTabView } from '@/components/NewTabView'
import { SponsorButton } from '@/components/Popovers'
import { ReleaseCarouselModal } from '@/components/ReleaseCarouselModal'
import { WHATS_NEW_SEEN_KEY } from '@/lib/whatsNew'
import { SettingsView, type SettingsTab } from '@/components/SettingsView'
import { Sidebar, type ChecklistState, type NavTab } from '@/components/Sidebar'
import { WindowControls } from '@/components/WindowControls'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { MeetingDialog } from '@/features/meetings/MeetingDialog'
import { Home } from '@/features/home/Home'
import { ModelSetupBanner } from '@/features/meetings/ModelSetupBanner'
import { observeModels } from '@/features/meetings/modelSetup'
import { AudioSources } from '@/features/audio/AudioSources'
import { CaptureControls } from '@/features/audio/CaptureControls'
import { ShareCheck } from '@/features/audio/ShareCheck'
import { observeAudio, useAudio } from '@/features/audio/audio'
import { Overlay } from '@/features/meetings/Overlay'
import { enterOverlay } from '@/features/meetings/window'
import { useMeetings, type Meeting } from '@/features/meetings/meetings'

export function App() {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    preferences?.sidebarOpen ?? window.innerWidth >= 900,
  )
  const [recent, setRecent] = useState<Meeting | null>(null)
  const [quickNew, setQuickNew] = useState(false)
  const [newTabOpen, setNewTabOpen] = useState(false)
  const [navSeq, setNavSeq] = useState(0)
  const [activeTab, setActiveTab] = useState<NavTab>('home')
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('preferences')
  const [accountOpen, setAccountOpen] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>(preferences?.theme ?? 'dark')
  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  const [active, setActive] = useState<{ meeting: Meeting; restore: () => Promise<void> } | null>(null)
  const [restoreError, setRestoreError] = useState(false)
  const [testWindow, setTestWindow] = useState<{ restore: () => Promise<void> } | null>(null)
  const [privacyReviewed] = useState(preferences?.privacyReviewed ?? false)
  const [audioTested, setAudioTested] = useState(preferences?.audioTested ?? false)
  const [shareVerified, setShareVerified] = useState(preferences?.shareVerified ?? false)
  const [unfinished, setUnfinished] = useState<string | null>(null)
  const [appVersion, setAppVersion] = useState(APP_VERSION)
  const [highlightsOpen, setHighlightsOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const failed = useStorage(state => state.failed)

  useEffect(() => {
    if (!isTauri()) return
    let active = true
    void getRuntimeInfo().then(info => {
      if (!active || !info?.version) return
      setAppVersion(info.version)
      if (!/^\d+\.\d+\.\d+$/.test(info.version)) return
      try {
        if (localStorage.getItem(WHATS_NEW_SEEN_KEY) !== info.version) {
          setHighlightsOpen(true)
        }
      } catch {
        // Storage may be unavailable; skip auto-opening.
      }
    }).catch(() => {})
    return () => { active = false }
  }, [])

  function closeHighlights() {
    setHighlightsOpen(false)
    try {
      if (/^\d+\.\d+\.\d+$/.test(appVersion)) {
        localStorage.setItem(WHATS_NEW_SEEN_KEY, appVersion)
      }
    } catch {
      // Ignore unavailable storage.
    }
  }

  useEffect(() => {
    updatePreferences({ theme, sidebarOpen, privacyReviewed, audioTested, shareVerified })
  }, [theme, sidebarOpen, privacyReviewed, audioTested, shareVerified])

  async function finish(id: string) {
    try {
      await useMeetings.getState().finish(id)
      setUnfinished(null)
    } catch {
      setUnfinished(id)
    }
  }

  // Session expiry can close the workspace while a capture or overlay is active.
  useEffect(() => useAccount.subscribe((account, previous) => {
    if (!previous.email || account.email) return
    const audio = useAudio.getState()
    if (audio.busy || audio.phase !== 'idle') void audio.control('stop')
    void (active ?? testWindow)?.restore().catch(() => {})
  }), [active, testWindow])
  useEffect(observeAudio, [])
  useEffect(observeModels, [])

  useEffect(() => {
    return useAudio.subscribe((state, previous) => {
      if (state.phase === 'live' && previous.phase !== 'live') setAudioTested(true)
    })
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('sidenote.theme', theme)
    } catch {
      // Storage may be unavailable; SQLite preference remains authoritative.
    }
  }, [theme])

  useEffect(() => {
    if (active || testWindow) return
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      const key = event.key.toLowerCase()
      if (document.querySelector('[role=dialog]')) return
      if (key === '5') {
        event.preventDefault()
        setActiveTab('settings')
        setSettingsTab('preferences')
      } else if (key === 'b') {
        event.preventDefault()
        setSidebarOpen(prev => !prev)
      } else if (key === '1') {
        event.preventDefault()
        setActiveTab('home')
      } else if (key === '2') {
        event.preventDefault()
        setActiveTab('meetings')
      } else if (key === '3') {
        event.preventDefault()
        setActiveTab('settings')
        setSettingsTab('shortcuts')
      } else if (key === '4') {
        event.preventDefault()
        setAccountOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, testWindow])

  const checklist: ChecklistState = {
    privacyReviewed,
    audioTested,
    shareVerified,
  }

  async function activate(meeting: Meeting) {
    setRestoreError(false)
    const restore = await enterOverlay()
    setNewTabOpen(false)
    setActiveTab('home')
    setActive({ meeting, restore })
  }

  if (testWindow) {
    return <ShareCheck close={() => {
      void testWindow.restore().catch(() => setRestoreError(true)).finally(() => setTestWindow(null))
    }} />
  }

  if (active) {
    return <Overlay meeting={active.meeting} onEnd={async () => {
      await useAudio.getState().control('stop')
      try {
        await active.restore()
      } catch {
        setRestoreError(true)
      }
      await finish(active.meeting.id)
      setActive(null)
    }} />
  }

  const handleSelectNav = (tab: NavTab) => {
    setNewTabOpen(false)
    setActiveTab(tab)
    if (tab !== activeTab || newTabOpen) setNavSeq(n => n + 1)
    if (typeof window !== 'undefined' && window.innerWidth < 760) {
      setSidebarOpen(false)
    }
  }

  const handleOpenModels = () => {
    setAccountOpen(false)
    handleSelectNav('settings')
    setSettingsTab('preferences')
    window.requestAnimationFrame(() => {
      document.getElementById('models-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const tabMeta: Record<NavTab, { label: string; Icon: typeof CalendarDays }> = {
    home: { label: 'Meetings', Icon: CalendarDays },
    meetings: { label: 'Audio sources', Icon: Headphones },
    settings: { label: 'Settings', Icon: Settings },
  }
  const ActiveTabIcon = tabMeta[activeTab].Icon

  return (
    <div
      className={
        isTauri()
          ? 'flex h-dvh flex-col overflow-hidden border bg-background text-foreground'
          : 'flex h-dvh flex-col overflow-hidden bg-background text-foreground'
      }
    >
      <header data-tauri-drag-region className="relative flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-background pl-2.5 pr-0 select-none">
        <div className="flex items-center gap-2">
          <Tooltip label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'} shortcut="Ctrl+B" side="bottom">
            <Button
              variant="ghost"
              size="icon"
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              aria-expanded={sidebarOpen}
              onClick={() => {
                if (newTabOpen) setNewTabOpen(false)
                setSidebarOpen((prev) => !prev)
              }}
            >
              <Menu size={14} />
            </Button>
          </Tooltip>
          {newTabOpen ? (
            <>
              <button
                type="button"
                onClick={() => setNewTabOpen(false)}
                className="tab-btn-inactive flex h-[28px] items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium transition-colors hover:text-foreground"
              >
                <ActiveTabIcon size={13} />
                <span>{tabMeta[activeTab].label}</span>
              </button>
              <span aria-hidden="true" className="h-4 w-px bg-[var(--border-strong)]" />
              <div className="surface-btn flex h-[28px] items-center gap-1.5 rounded-[7px] pl-2.5 pr-1.5 text-[12px] font-medium text-foreground">
                <FileText size={13} className="text-muted-foreground" />
                <span>New tab</span>
                <button
                  type="button"
                  aria-label="Close new tab"
                  onClick={() => setNewTabOpen(false)}
                  className="ml-0.5 grid size-5 place-items-center rounded-[4px] text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
                >
                  <X size={12} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="surface-btn flex h-[28px] items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium text-foreground">
                <ActiveTabIcon size={13} className="text-muted-foreground" />
                <span>{tabMeta[activeTab].label}</span>
              </div>
              <Tooltip label="New tab" side="bottom">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Add meeting"
                  onClick={() => {
                    setNewTabOpen(true)
                    setNavSeq(n => n + 1)
                  }}
                >
                  <Plus size={14} />
                </Button>
              </Tooltip>
            </>
          )}
        </div>

        <div data-tauri-drag-region className="h-full flex-1" />

        <div className="flex items-center gap-1 pr-2">
          <CaptureControls />
          <SponsorButton />
          <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[var(--border-strong)]" />
          <Tooltip label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} side="bottom">
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </Button>
          </Tooltip>
          <About />
        </div>
        <WindowControls />
        {navSeq > 0 && <span key={navSeq} aria-hidden="true" className="top-progress" />}
      </header>

      <div className="flex min-h-0 flex-1">
        {newTabOpen ? (
          <NewTabView
            modalOpen={Boolean(recent || quickNew)}
            onNewMeeting={() => {
              setRecent(null)
              setQuickNew(true)
            }}
            onBrowseAll={() => {
              setNewTabOpen(false)
              setActiveTab('home')
              setNavSeq(n => n + 1)
            }}
            onOpenMeeting={meeting => {
              setQuickNew(false)
              setRecent(meeting)
            }}
          />
        ) : (
          <>
            <Sidebar
              open={sidebarOpen}
              account={<AccountButton
                open={sidebarOpen}
                theme={theme}
                onToggleTheme={toggleTheme}
                onSettings={() => setAccountOpen(true)}
                onFeedback={() => setFeedbackOpen(true)}
                onWhatsNew={() => setHighlightsOpen(true)}
              />}
              activeTab={activeTab}
              checklist={checklist}
              onSelect={handleSelectNav}
              onRecent={meeting => {
                handleSelectNav('home')
                useMeetings.getState().selectTab(meeting.ended ? 'past' : 'today')
                setRecent(meeting)
              }}
              onNewMeeting={() => setQuickNew(true)}
              onCloseMobile={() => setSidebarOpen(false)}
            />

            <div className="workspace-scroll min-w-0 flex-1 overflow-y-auto overscroll-contain bg-workspace">
              <main className="mx-auto max-w-[1080px] px-7 py-8 sm:px-14 sm:py-10">
                {failed && <p role="alert" className="mb-4 text-sm">We couldn’t save your changes. <button className="underline" onClick={() => updatePreferences({})}>Retry</button></p>}
                {unfinished && <p role="alert" className="mb-4 text-sm">Your meeting ended, but we couldn’t move it to Past. <button className="underline" onClick={() => void finish(unfinished)}>Retry</button></p>}
                {restoreError && <p role="alert" className="mb-4 text-sm">Restart Sidenote to restore your window settings.</p>}
                <ModelSetupBanner />
                <div key={activeTab} className="view-enter">
                  {activeTab === 'settings' ? (
                    <SettingsView tab={settingsTab} onTabChange={setSettingsTab} />
                  ) : activeTab === 'home' ? (
                    <Home onAudioSources={() => handleSelectNav('meetings')} activate={activate} />
                  ) : (
                    <AudioSources back={() => setActiveTab('home')} preflight={async () => {
                      setRestoreError(false)
                      const restore = await enterOverlay()
                      setShareVerified(true)
                      setTestWindow({ restore })
                    }} />
                  )}
                </div>
              </main>
            </div>
          </>
        )}

        {(recent || quickNew) && (
          <MeetingDialog
            key={quickNew ? 'new' : recent!.id}
            initial={quickNew ? null : recent}
            close={() => {
              setRecent(null)
              setQuickNew(false)
            }}
            activate={async meeting => {
              await activate(meeting)
              setRecent(null)
              setQuickNew(false)
            }}
          />
        )}
      </div>
      {accountOpen && (
        <AccountDialog theme={theme} onToggleTheme={toggleTheme}
          onOpenModels={handleOpenModels} onClose={() => setAccountOpen(false)} />
      )}
      <ReleaseCarouselModal open={highlightsOpen} version={appVersion} onClose={closeHighlights} />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  )
}
