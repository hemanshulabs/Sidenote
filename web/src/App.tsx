import { useRelease } from './data/release'
import {
  ArrowRight,
  Cpu,
  Download,
  FileText,
  GitPullRequest,
  Keyboard,
  Layers,
  Menu,
  Mic,
  Moon,
  Search,
  ShieldCheck,
  Star,
  Sun,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { DownloadPage } from './components/DownloadPage'
import { Tooltip } from './components/Tooltip'
import { featureGrid, releaseUrl, repoUrl, type FeatureGridItem } from './data/sidenote'

function GitHubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="shrink-0">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

const iconMap: Record<FeatureGridItem['icon'], typeof Mic> = {
  mic: Mic,
  file: FileText,
  cpu: Cpu,
  layers: Layers,
  keyboard: Keyboard,
  shield: ShieldCheck,
}

export function App() {
  const updates = useRelease()
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [page, setPage] = useState<'landing' | 'download'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#download' ? 'download' : 'landing',
  )
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<'overview' | 'features'>('overview')
  const [navSeq, setNavSeq] = useState(0)
  const [bootReady, setBootReady] = useState(false)
  const [dismissedTag, setDismissedTag] = useState<string | null>(() => {
    try {
      return localStorage.getItem('sidenote.dismissedBanner')
    } catch {
      return null
    }
  })
  const menuRef = useRef<HTMLDivElement>(null)
  const heroImgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const loader = document.getElementById('boot-loader')
    if (!loader) {
      const id = window.setTimeout(() => setBootReady(true), 0)
      return () => window.clearTimeout(id)
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const startedAt = performance.now()
    let settled = false
    let minTimer = 0
    let maxTimer = 0
    let removeTimer = 0

    const dismiss = () => {
      if (settled) return
      settled = true
      window.clearTimeout(minTimer)
      window.clearTimeout(maxTimer)
      const finish = () => {
        setBootReady(true)
        loader.dataset.state = 'done'
        removeTimer = window.setTimeout(() => loader.remove(), reducedMotion ? 0 : 260)
      }
      if (reducedMotion) {
        finish()
        return
      }
      const remaining = Math.max(0, 480 - (performance.now() - startedAt))
      minTimer = window.setTimeout(finish, remaining)
    }

    const fontsReady = document.fonts?.ready.catch(() => {}) ?? Promise.resolve()
    const heroImg = heroImgRef.current
    const heroReady = heroImg && !heroImg.complete
      ? new Promise<void>(resolve => {
          const done = () => {
            heroImg.removeEventListener('load', done)
            heroImg.removeEventListener('error', done)
            resolve()
          }
          heroImg.addEventListener('load', done, { once: true })
          heroImg.addEventListener('error', done, { once: true })
        })
      : Promise.resolve()

    void Promise.all([fontsReady, heroReady]).then(dismiss)
    maxTimer = window.setTimeout(dismiss, 1400)

    return () => {
      settled = true
      window.clearTimeout(minTimer)
      window.clearTimeout(maxTimer)
      window.clearTimeout(removeTimer)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const onHashChange = () => {
      setPage(window.location.hash === '#download' ? 'download' : 'landing')
      setMenuOpen(false)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (page !== 'landing') return
    const updateActive = () => {
      const featuresEl = document.getElementById('features')
      const offset = 180
      if (featuresEl && featuresEl.getBoundingClientRect().top <= offset) {
        setActiveSection('features')
      } else {
        setActiveSection('overview')
      }
    }
    updateActive()
    window.addEventListener('scroll', updateActive, { passive: true })
    window.addEventListener('resize', updateActive)
    return () => {
      window.removeEventListener('scroll', updateActive)
      window.removeEventListener('resize', updateActive)
    }
  }, [page])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setMenuOpen(false)
        setSearchOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function openDownload() {
    window.location.hash = '#download'
    setPage('download')
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  function openLanding(hash = '') {
    setPage('landing')
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    if (hash) {
      const next = hash === '#features' ? 'features' : 'overview'
      setActiveSection(next)
      window.location.hash = hash
      requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }))
    } else {
      setActiveSection('overview')
      window.history.replaceState(null, '', '#')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-workspace text-foreground">
      <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-strong)] bg-background">
        <div className="mx-auto flex h-full max-w-[1180px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-4 lg:flex-1">
            <button
              type="button"
              onClick={() => openLanding()}
              className="flex shrink-0 items-center gap-2.5 rounded-[6px] py-1 pr-1 text-[15px] font-medium tracking-[-0.015em] text-foreground transition-opacity hover:opacity-90"
            >
              <img src="/sidenote.svg" alt="" width={24} height={24} className="size-6 shrink-0" />
              <span>Sidenote</span>
            </button>

            <span aria-hidden="true" className="hidden h-5 w-px shrink-0 bg-[var(--border-strong)] sm:block" />

            <nav aria-label="Primary links" className="hidden items-center gap-1.5 sm:flex">
              {([
                { id: 'overview', label: 'Overview', hash: '' },
                { id: 'features', label: 'Features', hash: '#features' },
              ] as const).map(item => {
                const active = page === 'landing' && activeSection === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'location' : undefined}
                    onClick={() => openLanding(item.hash)}
                    className={
                      active
                        ? 'surface-btn inline-flex h-8 items-center rounded-[6px] px-3 text-[13.5px] font-medium text-foreground whitespace-nowrap'
                        : 'inline-flex h-8 items-center rounded-[6px] px-3 text-[13.5px] font-medium text-muted whitespace-nowrap transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.97]'
                    }
                  >
                    {item.label}
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="hidden shrink-0 lg:flex">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-[260px] items-center gap-2.5 rounded-[6px] border border-[var(--border-btn-secondary)] bg-workspace px-3 text-[13.5px] text-muted transition-[border-color,color,background-color] duration-120 hover:border-[var(--border-popover)] hover:text-foreground"
            >
              <Search size={14} className="shrink-0" />
              <span className="truncate">Search…</span>
              <span className="ml-auto rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 font-sans text-[11px] leading-none text-muted">
                Ctrl+K
              </span>
            </button>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5 lg:flex-1">
            <Tooltip label="Search" shortcut="Ctrl+K">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="grid size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96] lg:hidden"
              >
                <Search size={16} />
              </button>
            </Tooltip>

            <Tooltip label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <button
                type="button"
                onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="grid size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96]"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </Tooltip>

            <Tooltip label="GitHub">
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="hidden size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96] sm:grid"
              >
                <GitHubIcon size={16} />
              </a>
            </Tooltip>

            <div ref={menuRef} className="relative sm:hidden">
              <button
                type="button"
                aria-label="Navigation menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(prev => !prev)}
                className="grid size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96]"
              >
                {menuOpen ? <X size={16} /> : <Menu size={16} />}
              </button>
              {menuOpen && (
                <div className="popover-surface fixed right-5 top-[62px] z-50 w-52 rounded-[8px] p-1.5">
                  {([
                    { id: 'overview', label: 'Overview', hash: '' },
                    { id: 'features', label: 'Features', hash: '#features' },
                  ] as const).map(item => {
                    const active = page === 'landing' && activeSection === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'location' : undefined}
                        onClick={() => openLanding(item.hash)}
                        className={
                          active
                            ? 'flex w-full items-center rounded-[5px] bg-[var(--accent-blue)] px-3 py-2 text-left text-[14px] font-medium text-white'
                            : 'flex w-full items-center rounded-[5px] px-3 py-2 text-left text-[14px] font-medium text-foreground hover:bg-[var(--bg-hover)]'
                        }
                      >
                        {item.label}
                      </button>
                    )
                  })}
                  <div className="my-1.5 border-t border-[var(--border-subtle)]" />
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[5px] px-3 py-2 text-[14px] font-medium text-muted hover:bg-[var(--bg-hover)] hover:text-foreground"
                  >
                    <GitHubIcon size={15} />
                    <span>GitHub</span>
                  </a>
                </div>
              )}
            </div>

            <span aria-hidden="true" className="mx-1 hidden h-5 w-px shrink-0 bg-[var(--border-strong)] sm:block" />

            <button
              type="button"
              onClick={openDownload}
              aria-current={page === 'download' ? 'page' : undefined}
              className={
                page === 'download'
                  ? 'surface-btn inline-flex h-8 items-center gap-2 rounded-[6px] px-3.5 text-[13.5px] font-medium whitespace-nowrap'
                  : 'primary-btn inline-flex h-8 items-center gap-2 rounded-[6px] px-3.5 text-[13.5px] font-medium whitespace-nowrap'
              }
            >
              <Download size={14} className="hidden sm:block" />
              <span>Download</span>
            </button>
          </div>
        </div>
        {navSeq > 0 && <span key={navSeq} aria-hidden="true" className="top-progress" />}
      </header>

      <main className="flex-1">
        {page === 'download' ? (
          <DownloadPage {...updates} />
        ) : (
          <div className={bootReady ? 'panel-enter' : undefined}>
            {updates.release && dismissedTag !== updates.release.tag && (
              <aside
                aria-label="Latest release announcement"
                className="border-b border-[var(--border-subtle)] bg-card-inset"
              >
                <div className="mx-auto flex min-h-10 max-w-[1180px] items-center justify-between gap-2 px-4 py-1.5 sm:gap-3 sm:px-8">
                  <span aria-hidden="true" className="hidden size-7 shrink-0 sm:block" />

                  <a
                    href={updates.release?.notes ?? releaseUrl + '/latest'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-w-0 flex-1 flex-wrap items-center justify-start gap-x-2.5 gap-y-1 text-[12.5px] leading-5 tracking-[-0.01em] sm:justify-center sm:text-[13px]"
                  >
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[5px] border border-[var(--border-popover)] bg-elevated px-2 py-0.5 text-[11.5px] font-medium tabular-nums text-foreground transition-colors group-hover:border-[var(--accent-toggle)] sm:text-[12px]">
                      <span aria-hidden="true" className="leading-none">🎉</span>
                      <span>{updates.release ? updates.release.tag : 'New'}</span>
                    </span>

                    <span className="shrink-0 font-medium text-foreground">
                      New version released
                    </span>

                    <span className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground underline decoration-[var(--border-popover)] underline-offset-4 transition-colors group-hover:decoration-foreground">
                      <span>Release notes</span>
                      <ArrowRight size={13} className="transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-x-0.5" />
                    </span>
                  </a>

                  <button
                    type="button"
                    aria-label="Dismiss release announcement"
                    onClick={() => {
                      if (!updates.release) return
                      const tag = updates.release.tag
                      setDismissedTag(tag)
                      try {
                        localStorage.setItem('sidenote.dismissedBanner', tag)
                      } catch {
                        // Ignore unavailable storage.
                      }
                    }}
                    className="grid size-7 shrink-0 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96]"
                  >
                    <X size={14} />
                  </button>
                </div>
              </aside>
            )}

            <section className="mx-auto max-w-[1180px] px-5 pt-14 pb-16 sm:px-8 sm:pt-20 sm:pb-20">
              <div className="mx-auto max-w-[780px] text-center">
                <h1 className="text-[38px] font-medium leading-[1.06] tracking-[-0.035em] text-balance text-foreground sm:text-[54px] lg:text-[62px]">
                  Bring your experience into the conversation
                </h1>

                <p className="mx-auto mt-5 max-w-[600px] text-[16.5px] leading-[1.6] text-balance text-muted sm:text-[18.5px]">
                  Sidenote listens to selected Google Meet playback, detects questions locally and drafts concise answers from your brief.
                </p>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={openDownload}
                    className="primary-btn inline-flex h-11 items-center gap-2.5 rounded-[7px] px-5 text-[14.5px] font-medium whitespace-nowrap"
                  >
                    <span>Download Sidenote</span>
                    <ArrowRight size={16} />
                  </button>

                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="surface-btn inline-flex h-11 items-center gap-2 rounded-[7px] px-5 text-[14.5px] font-medium whitespace-nowrap"
                  >
                    <Star size={15} />
                    <span>Give us a star</span>
                  </a>

                  <a
                    href={`${repoUrl}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="surface-btn inline-flex h-11 items-center gap-2 rounded-[7px] px-5 text-[14.5px] font-medium whitespace-nowrap"
                  >
                    <GitPullRequest size={15} />
                    <span>Contribute</span>
                  </a>
                </div>
              </div>

              <div className="mt-12 sm:mt-16">
                <div className="overflow-hidden rounded-[10px] border border-[var(--border-popover)] bg-background">
                  <img
                    ref={heroImgRef}
                    src="/sidenote.png"
                    alt="Sidenote desktop app showing the Meetings workspace, sidebar navigation, and setup checklist"
                    width={1920}
                    height={1080}
                    fetchPriority="high"
                    className="block h-auto w-full"
                  />
                </div>
                <p className="mt-4 text-center text-[13px] leading-6 text-muted">
                  Use Sidenote only when everyone agrees to transcription and the interviewer permits AI assistance.
                </p>
              </div>
            </section>

            <section id="features" className="mx-auto max-w-[1180px] scroll-mt-16 px-5 sm:px-8">
              <div className="border-t border-[var(--border-subtle)] py-16 sm:py-20">
                <div className="border-b border-[var(--border-subtle)] pb-6">
                  <h2 className="text-[30px] font-medium leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[38px]">
                    Features
                  </h2>
                  <p className="mt-2 text-[16px] leading-[1.6] text-muted">
                    Built for focused interviews on Windows, macOS, and Linux.
                  </p>
                </div>

                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {featureGrid.map((item, idx) => {
                    const Icon = iconMap[item.icon]
                    return (
                      <article
                        key={item.id}
                        style={bootReady ? { animationDelay: `${idx * 35}ms` } : undefined}
                        className={`${bootReady ? 'card-enter ' : ''}flex flex-col rounded-[8px] border border-[var(--border-card)] bg-elevated p-1.5 transition-colors duration-150 hover:border-[var(--accent-toggle)]`}
                      >
                        <div className="flex items-center justify-between gap-3 px-3.5 pt-3 pb-3.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Icon size={16} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden="true" />
                            <h3 className="truncate text-[15.5px] font-medium text-foreground">{item.title}</h3>
                          </div>
                          <span className="text-[12.5px] tabular-nums text-muted">
                            0{idx + 1}
                          </span>
                        </div>

                        <div className="flex min-h-[136px] flex-1 flex-col justify-between gap-5 rounded-[5px] bg-card-inset p-5">
                          <p className="text-[14.5px] leading-[1.65] text-muted">
                            {item.description}
                          </p>

                          {item.keys ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.keys.map(key => (
                                <kbd
                                  key={key}
                                  className="keycap inline-flex h-6 items-center rounded-[5px] px-2 font-sans text-[11.5px] font-medium"
                                >
                                  {key}
                                </kbd>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </div>
            </section>

            <section className="mx-auto max-w-[1180px] px-5 sm:px-8">
              <div className="border-t border-[var(--border-subtle)] py-16 sm:py-20">
                <div className="flex flex-col gap-6 rounded-[10px] border border-[var(--border-strong)] bg-elevated p-7 sm:flex-row sm:items-center sm:justify-between sm:p-10">
                  <div className="flex items-start gap-4">
                    <img src="/sidenote.svg" alt="" width={44} height={44} className="mt-0.5 size-11 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-[24px] font-medium leading-[1.2] tracking-[-0.025em] text-foreground sm:text-[28px]">
                        Start with your next interview
                      </h2>
                      <p className="mt-2 max-w-[480px] text-[15px] leading-[1.6] text-muted">
                        Set up Sidenote on Windows, macOS, or Linux and prepare your brief before your call.
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={openDownload}
                      className="primary-btn inline-flex h-11 items-center gap-2 rounded-[7px] px-5 text-[14.5px] font-medium whitespace-nowrap"
                    >
                      <span>Download Sidenote</span>
                      <ArrowRight size={15} />
                    </button>
                    <a
                      href={updates.release?.notes ?? releaseUrl + '/latest'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="surface-btn inline-flex h-11 items-center gap-2 rounded-[7px] px-5 text-[14.5px] font-medium whitespace-nowrap"
                    >
                      <span>Release notes</span>
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-strong)] bg-background">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <div className="grid gap-10 py-12 sm:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] sm:py-14">
            <div className="min-w-0 space-y-3.5">
              <button
                type="button"
                onClick={() => openLanding()}
                className="flex items-center gap-2.5 text-[15px] font-medium tracking-[-0.015em] text-foreground"
              >
                <img src="/sidenote.svg" alt="" width={22} height={22} className="size-[22px] shrink-0" />
                <span>Sidenote</span>
              </button>
              <p className="max-w-[300px] text-[13.5px] leading-[1.6] text-muted">
                Local-first interview assistant for Windows, macOS, and Linux. Built for sessions where AI assistance is permitted.
              </p>
              <p className="inline-flex items-center gap-2 rounded-[5px] border border-[var(--border-popover)] px-2.5 py-0.5 text-[12px] font-medium tabular-nums text-foreground/85">
                <span className="size-1.5 rounded-full bg-[var(--ready)]" aria-hidden="true" />
                {updates.release ? `${updates.release.tag} · Windows · macOS · Linux` : 'Windows · macOS · Linux'}
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Product</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li>
                  <button type="button" onClick={() => openLanding()} className="transition-colors hover:text-foreground">
                    Overview
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => openLanding('#features')} className="transition-colors hover:text-foreground">
                    Features
                  </button>
                </li>
                <li>
                  <button type="button" onClick={openDownload} className="transition-colors hover:text-foreground">
                    Download
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Releases</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li>
                  <a
                    href={updates.release?.notes ?? releaseUrl + '/latest'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    Release notes
                  </a>
                </li>
                <li>
                  <a
                    href={releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    All releases
                  </a>
                </li>
                <li>
                  <button type="button" onClick={openDownload} className="transition-colors hover:text-foreground">
                    Installers
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Project</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li>
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    GitHub repository
                  </a>
                </li>
                <li>
                  <a
                    href={`${repoUrl}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    Report an issue
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/sponsors/hemanshulabs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-foreground"
                  >
                    Sponsor hemanshulabs
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] py-5">
            <p className="text-[13px] text-muted">
              Sidenote by hemanshulabs · Windows, macOS &amp; Linux
            </p>

            <div className="flex items-center gap-1.5">
              <Tooltip label="GitHub">
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub repository"
                  className="grid size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96]"
                >
                  <GitHubIcon size={16} />
                </a>
              </Tooltip>
              <Tooltip label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
                <button
                  type="button"
                  onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="grid size-8 place-items-center rounded-[6px] text-muted transition-[color,background-color,transform] duration-120 hover:bg-[var(--bg-hover)] hover:text-foreground motion-safe:active:scale-[0.96]"
                >
                  {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                </button>
              </Tooltip>
            </div>
          </div>
        </div>
      </footer>

      <CommandPalette
        open={searchOpen}
        theme={theme}
        onClose={() => setSearchOpen(false)}
        onNavigate={target => {
          if (target === 'download') openDownload()
          else if (target === 'overview') openLanding()
          else openLanding(`#${target}`)
        }}
        onToggleTheme={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
      />
    </div>
  )
}
