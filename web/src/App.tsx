import { GitHubIcon } from './components/ProviderIcons'
import { useContributors, type Contributor } from './data/contributors'
import { useRelease } from './data/release'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  GitPullRequest,
  Menu,
  Moon,
  Search,
  Star,
  Sun,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CapabilityPage } from './components/CapabilityPage'
import { CommandPalette, type NavTarget } from './components/CommandPalette'
import { DocsPage } from './components/DocsPage'
import { DownloadPage } from './components/DownloadPage'
import { HeroTimeline } from './components/HeroTimeline'
import { SessionFlow } from './components/SessionFlow'
import { Tooltip } from './components/Tooltip'
import { applyFavicon, getLogoSrc } from './lib/themeAssets'
import { capabilities } from './data/capabilities'
import { docArticles } from './data/docs'
import {
  landingFaq,
  releaseUrl,
  repoUrl,
} from './data/sidenote'

type SectionId = 'overview' | 'session-flow' | 'features' | 'contributors'

const navItems: Array<{ id: SectionId; label: string; hash: string }> = [
  { id: 'overview', label: 'Overview', hash: '' },
  { id: 'session-flow', label: 'Workflow', hash: '#session-flow' },
  { id: 'features', label: 'Features', hash: '#features' },
  { id: 'contributors', label: 'Contributors', hash: '#contributors' },
]

function ContributorCard({ contributor }: { contributor: Contributor }) {
  const [imgFailed, setImgFailed] = useState(false)
  const initials = contributor.login.slice(0, 2).toUpperCase()
  const countLabel = `${contributor.contributions} ${contributor.contributions === 1 ? 'commit' : 'commits'}`

  return (
    <a
      href={contributor.html_url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3 rounded-[7px] px-3 py-2.5 transition-colors hover:bg-[var(--bg-hover)]"
    >
      {imgFailed ? (
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-[7px] border border-[var(--border-strong)] bg-muted-bg text-[11.5px] font-medium text-foreground"
        >
          {initials}
        </span>
      ) : (
        <img
          src={`${contributor.avatar_url}${contributor.avatar_url.includes('?') ? '&' : '?'}s=96`}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="size-9 shrink-0 rounded-[7px] border border-[var(--border-strong)] bg-muted-bg object-cover"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-foreground transition-colors group-hover:text-[var(--accent-text)]">
          @{contributor.login}
        </p>
        <p className="text-[12px] tabular-nums text-muted">{countLabel}</p>
      </div>
      <ArrowUpRight
        size={14}
        aria-hidden="true"
        className="shrink-0 text-[var(--fg-subtle)] transition-colors group-hover:text-foreground"
      />
    </a>
  )
}

type RouteState =
  | { page: 'landing'; slug: null }
  | { page: 'download'; slug: null }
  | { page: 'docs'; slug: string | null }
  | { page: 'capability'; slug: string }

function parseRoute(hash: string): RouteState {
  if (hash === '#download') return { page: 'download', slug: null }
  if (hash === '#docs') return { page: 'docs', slug: null }
  if (hash.startsWith('#docs/')) return { page: 'docs', slug: hash.slice('#docs/'.length) || null }
  if (hash.startsWith('#capabilities/')) {
    const slug = hash.slice('#capabilities/'.length)
    if (capabilities.some(item => item.slug === slug)) {
      return { page: 'capability', slug }
    }
  }
  return { page: 'landing', slug: null }
}

export function App() {
  const updates = useRelease()
  const contributors = useContributors()
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const [route, setRoute] = useState<RouteState>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.hash) : { page: 'landing', slug: null },
  )
  const page = route.page
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<SectionId>('overview')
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
        removeTimer = window.setTimeout(() => loader.remove(), reducedMotion ? 0 : 220)
      }
      if (reducedMotion) {
        finish()
        return
      }
      const remaining = Math.max(0, 200 - (performance.now() - startedAt))
      minTimer = window.setTimeout(finish, remaining)
    }

    const fontsReady = document.fonts?.ready.catch(() => {}) ?? Promise.resolve()
    void fontsReady.then(dismiss)
    maxTimer = window.setTimeout(dismiss, 900)

    return () => {
      settled = true
      window.clearTimeout(minTimer)
      window.clearTimeout(maxTimer)
      window.clearTimeout(removeTimer)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    applyFavicon(theme)
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#141414' : '#ececec')
    }
  }, [theme])

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute(window.location.hash))
      setMenuOpen(false)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    if (page !== 'landing') return
    const order: SectionId[] = ['contributors', 'features', 'session-flow']
    const updateActive = () => {
      const offset = 200
      for (const id of order) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= offset) {
          setActiveSection(id)
          return
        }
      }
      setActiveSection('overview')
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
    setRoute({ page: 'download', slug: null })
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  function openDocs(slug: string | null = null) {
    window.location.hash = slug ? `#docs/${slug}` : '#docs'
    setRoute({ page: 'docs', slug })
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  function openCapability(slug: string) {
    window.location.hash = `#capabilities/${slug}`
    setRoute({ page: 'capability', slug })
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  function openLanding(hash = '') {
    setRoute({ page: 'landing', slug: null })
    setMenuOpen(false)
    setNavSeq(n => n + 1)
    if (hash) {
      const targetId = hash.slice(1) as SectionId
      if (navItems.some(item => item.id === targetId)) setActiveSection(targetId)
      window.location.hash = hash
      requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' }))
    } else {
      setActiveSection('overview')
      window.history.replaceState(null, '', '#')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function handleNavigate(target: NavTarget) {
    if (target === 'download') openDownload()
    else if (target === 'docs') openDocs()
    else if (target === 'overview') openLanding()
    else openLanding(`#${target}`)
  }

  const bannerVisible = Boolean(updates.release && dismissedTag !== updates.release.tag)
  const logoSrc = getLogoSrc(theme)

  return (
    <div className="flex min-h-screen flex-col bg-workspace text-foreground">
      <header className="site-header sticky top-0 z-40 h-[60px]">
        <div className="mx-auto flex h-full max-w-[1180px] items-center justify-between gap-4 px-5 md:grid md:grid-cols-[1fr_auto_1fr] sm:px-8">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => openLanding()}
              className="flex shrink-0 items-center gap-2 rounded-[7px] py-1 pr-2 text-[15px] font-semibold tracking-[-0.02em] text-foreground transition-opacity hover:opacity-85"
            >
              <span className="inline-block size-[22px] shrink-0" aria-hidden="true">
                <img src={logoSrc} alt="" width={22} height={22} className="brand-mark" />
              </span>
              <span className="-translate-y-[0.5px] leading-none">Sidenote</span>
            </button>
          </div>

          <nav aria-label="Primary links" className="hidden items-center justify-center gap-1 md:flex">
            {navItems.map(item => {
              const active =
                (page === 'landing' && activeSection === item.id) ||
                (page === 'capability' && item.id === 'features')
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'location' : undefined}
                  onClick={() => openLanding(item.hash)}
                  className={
                    active
                      ? 'inline-flex h-8 items-center rounded-[7px] bg-[var(--bg-nav-active)] px-3 text-[13px] font-medium text-foreground whitespace-nowrap transition-colors'
                      : 'inline-flex h-8 items-center rounded-[7px] px-3 text-[13px] font-medium text-muted whitespace-nowrap transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground'
                  }
                >
                  {item.label}
                </button>
              )
            })}
            <button
              type="button"
              aria-current={page === 'docs' ? 'page' : undefined}
              onClick={() => openDocs()}
              className={
                page === 'docs'
                  ? 'inline-flex h-8 items-center rounded-[7px] bg-[var(--bg-nav-active)] px-3 text-[13px] font-medium text-foreground whitespace-nowrap transition-colors'
                  : 'inline-flex h-8 items-center rounded-[7px] px-3 text-[13px] font-medium text-muted whitespace-nowrap transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground'
              }
            >
              Docs
            </button>
          </nav>

          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="hidden h-8 w-[184px] shrink-0 items-center gap-2 rounded-[7px] border border-[var(--border-subtle)] bg-[var(--bg-search-pill)] px-2.5 text-[12.5px] whitespace-nowrap text-muted transition-colors hover:border-[var(--border-card-hover)] hover:bg-[var(--bg-search-pill-hover)] hover:text-foreground xl:flex"
            >
              <Search size={13} className="shrink-0 opacity-80" />
              <span>Search…</span>
              <span className="ml-auto shrink-0 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-hover)] px-1.5 py-0.5 font-sans text-[10px] leading-none whitespace-nowrap text-muted">
                Ctrl K
              </span>
            </button>

            <Tooltip label="Search" shortcut="Ctrl+K">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="grid size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground xl:hidden"
              >
                <Search size={15} />
              </button>
            </Tooltip>

            <Tooltip label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
              <button
                type="button"
                onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="grid size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </Tooltip>

            <Tooltip label="GitHub">
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                className="hidden size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground sm:grid"
              >
                <GitHubIcon size={15} />
              </a>
            </Tooltip>

            <div ref={menuRef} className="relative md:hidden">
              <button
                type="button"
                aria-label="Navigation menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(prev => !prev)}
                className="grid size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
              >
                {menuOpen ? <X size={16} /> : <Menu size={16} />}
              </button>
              {menuOpen && (
                <div className="popover-surface fixed right-5 top-[66px] z-50 w-56 rounded-[10px] p-1.5">
                  {navItems.map(item => {
                    const active = page === 'landing' && activeSection === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'location' : undefined}
                        onClick={() => openLanding(item.hash)}
                        className={
                          active
                            ? 'flex w-full items-center rounded-[7px] bg-[var(--bg-nav-active)] px-3 py-2 text-left text-[13.5px] font-medium text-foreground'
                            : 'flex w-full items-center rounded-[7px] px-3 py-2 text-left text-[13.5px] font-medium text-muted hover:bg-[var(--bg-hover)] hover:text-foreground'
                        }
                      >
                        {item.label}
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    aria-current={page === 'docs' ? 'page' : undefined}
                    onClick={() => openDocs()}
                    className={
                      page === 'docs'
                        ? 'flex w-full items-center rounded-[7px] bg-[var(--bg-nav-active)] px-3 py-2 text-left text-[13.5px] font-medium text-foreground'
                        : 'flex w-full items-center rounded-[7px] px-3 py-2 text-left text-[13.5px] font-medium text-muted hover:bg-[var(--bg-hover)] hover:text-foreground'
                    }
                  >
                    Docs
                  </button>
                  <div className="my-1.5 h-px bg-[var(--border-subtle)]" />
                  <a
                    href={repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-[7px] px-3 py-2 text-[13.5px] font-medium text-muted hover:bg-[var(--bg-hover)] hover:text-foreground"
                  >
                    <GitHubIcon size={15} />
                    <span>GitHub</span>
                  </a>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openDownload}
              aria-current={page === 'download' ? 'page' : undefined}
              className="primary-btn ml-1 inline-flex h-8 items-center gap-1.5 rounded-[7px] px-3.5 text-[13px] font-medium whitespace-nowrap"
            >
              <Download size={13.5} className="hidden sm:block" />
              <span>Download</span>
            </button>
          </div>
        </div>
        {navSeq > 0 && <span key={navSeq} aria-hidden="true" className="top-progress" />}
      </header>

      <main className="flex-1">
        {page === 'download' ? (
          <DownloadPage {...updates} theme={theme} />
        ) : page === 'docs' ? (
          <DocsPage
            slug={route.slug}
            onSelectDoc={slug => openDocs(slug)}
            onOpenDownload={openDownload}
          />
        ) : page === 'capability' ? (
          <CapabilityPage
            slug={route.slug}
            onBack={() => openLanding('#features')}
            onSelectCapability={slug => openCapability(slug)}
            onOpenDoc={slug => openDocs(slug)}
            onOpenDownload={openDownload}
          />
        ) : (
          <div className={bootReady ? 'panel-enter' : undefined}>
            {updates.release && dismissedTag !== updates.release.tag && (
              <aside aria-label="Latest release announcement" className="banner-strip">
                <div className="mx-auto flex min-h-9 max-w-[1180px] items-center justify-between gap-2 px-4 py-1.5 sm:gap-3 sm:px-8">
                  <span aria-hidden="true" className="hidden size-6 shrink-0 sm:block" />
                  <a
                    href={updates.release.notes ?? releaseUrl + '/latest'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-w-0 flex-1 flex-wrap items-center justify-start gap-x-2.5 gap-y-1 text-[12.5px] leading-5 sm:justify-center"
                  >
                    <span className="font-medium tabular-nums text-[var(--accent-text)]">
                      {updates.release.tag}
                    </span>
                    <span aria-hidden="true" className="h-3 w-px shrink-0 bg-[var(--border-strong)]" />
                    <span className="truncate font-normal text-muted transition-colors group-hover:text-foreground">
                      Local-first overlay controls, Windows model setup &amp; multi-OS installers
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground">
                      <span>Release notes</span>
                      <ArrowRight size={12.5} className="transition-transform duration-150 group-hover:translate-x-0.5" />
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
                    className="grid size-6 shrink-0 place-items-center rounded-[5px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
                  >
                    <X size={13.5} />
                  </button>
                </div>
              </aside>
            )}

            {/* Hero */}
            <section
              className={`flex flex-col justify-center bg-workspace ${
                bannerVisible ? 'md:min-h-[calc(100svh-96px)]' : 'md:min-h-[calc(100svh-60px)]'
              }`}
            >
              <div className="mx-auto w-full max-w-[1180px] px-5 py-10 sm:px-8 sm:py-12">
                <div className="mx-auto max-w-[760px] text-center">
                  <h1
                    style={bootReady ? { animationDelay: '0ms' } : undefined}
                    className={`${bootReady ? 'fade-in ' : ''}text-[36px] font-medium leading-[1.08] tracking-[-0.032em] text-balance text-foreground sm:text-[52px] lg:text-[58px]`}
                  >
                    Bring your experience{' '}
                    <span className="text-muted">into the conversation</span>
                  </h1>

                  <p
                    style={bootReady ? { animationDelay: '55ms' } : undefined}
                    className={`${bootReady ? 'fade-in ' : ''}mx-auto mt-4 max-w-[680px] text-[15.5px] leading-[1.55] text-muted sm:text-[16.5px]`}
                  >
                    Local-first desktop assistant that drafts interview answers from your brief.
                  </p>

                  <div
                    style={bootReady ? { animationDelay: '105ms' } : undefined}
                    className={`${bootReady ? 'fade-in ' : ''}mt-6 flex flex-wrap items-center justify-center gap-2.5`}
                  >
                    <button
                      type="button"
                      onClick={openDownload}
                      className="primary-btn inline-flex h-10 items-center gap-2 rounded-[7px] px-5 text-[14px] font-medium whitespace-nowrap"
                    >
                      <span>Download Sidenote</span>
                      <ArrowRight size={15} />
                    </button>

                    <a
                      href={repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="surface-btn inline-flex h-10 items-center gap-2 rounded-[7px] px-4.5 text-[14px] font-medium whitespace-nowrap"
                    >
                      <Star size={14} />
                      <span>Give us a star</span>
                    </a>

                    <a
                      href={`${repoUrl}/issues`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-[7px] px-3 text-[14px] font-medium text-muted whitespace-nowrap transition-colors hover:text-foreground"
                    >
                      <GitPullRequest size={14} />
                      <span>Contribute</span>
                    </a>
                  </div>
                </div>

                <div
                  style={bootReady ? { animationDelay: '150ms' } : undefined}
                  className={`${bootReady ? 'fade-in ' : ''}mt-6 sm:mt-8`}
                >
                  <HeroTimeline />
                </div>
              </div>
            </section>

            {/* Session flow (animated step execution) */}
            <SessionFlow />

            {/* Features — Editorial list */}
            <section id="features" className="flex scroll-mt-[60px] flex-col justify-center bg-workspace md:min-h-[calc(100svh-60px)]">
              <div className="mx-auto w-full max-w-[1180px] px-5 py-8 sm:px-8 sm:py-9">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[32px]">
                      Six capabilities built for interviews
                    </h2>
                    <p className="mt-1.5 max-w-[560px] text-[14.5px] leading-[1.5] text-muted">
                      Local-first defaults on Windows 11 x64, with workspace installers for macOS and Linux.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openDownload}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start border-b border-[var(--border-strong)] pb-1 text-[13.5px] font-medium text-foreground transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] sm:self-auto"
                  >
                    <span>All installers</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                <div className="border-t border-[var(--border-subtle)]">
                  {capabilities.map(item => (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => openCapability(item.slug)}
                      className="group relative grid w-full items-center gap-3 border-b border-[var(--border-subtle)] py-3.5 text-left transition-colors md:grid-cols-[minmax(0,1.25fr)_minmax(0,1.35fr)_168px_38px] md:gap-8 md:py-[13px]"
                    >
                      <span aria-hidden="true" className="cap-hover-line" />
                      <h3 className="text-[18px] font-medium leading-[1.2] tracking-[-0.022em] text-foreground transition-colors group-hover:text-[var(--accent-text)] sm:text-[20px]">
                        {item.title}
                      </h3>
                      <p className="max-w-[380px] text-[13px] leading-[1.5] text-muted">
                        {item.description}
                      </p>
                      <div className="text-[12.5px] leading-[1.4] tabular-nums">
                        <p className="text-muted">{item.metaTop}</p>
                        <p className="font-medium text-foreground">{item.metaBottom}</p>
                      </div>
                      <span
                        aria-hidden="true"
                        className="hidden size-8 place-items-center rounded-[7px] border border-[var(--border-strong)] text-muted transition-colors duration-150 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-white md:grid"
                      >
                        <ArrowRight size={13.5} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Notes & Guides — 3-column visual editorial grid using notes-1,2,3.png */}
            <section id="notes" className="flex scroll-mt-[60px] flex-col justify-center bg-workspace md:min-h-[calc(100svh-60px)]">
              <div className="mx-auto w-full max-w-[1180px] px-5 py-8 sm:px-8 sm:py-9">
                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="max-w-[560px]">
                    <h2 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[34px]">
                      Notes on local setup, privacy and permitted use
                    </h2>
                    <p className="mt-2 text-[14.5px] leading-[1.5] text-muted">
                      Short guides covering how Sidenote runs on your machine.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDocs()}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start border-b border-[var(--border-strong)] pb-1 text-[13.5px] font-medium text-foreground transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)] sm:self-auto"
                  >
                    <span>All docs</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                <div className="grid gap-7 md:grid-cols-3 md:gap-6">
                  {docArticles.map(article => (
                    <button
                      key={article.slug}
                      type="button"
                      onClick={() => openDocs(article.slug)}
                      className="group flex flex-col text-left"
                    >
                      <div className="w-full overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-elevated">
                        <img
                          src={article.image}
                          alt=""
                          width={1024}
                          height={640}
                          loading="lazy"
                          className="block aspect-[16/10] w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                      </div>
                      <p className="mt-3 text-[12px] text-muted">{article.category} · {article.readTime}</p>
                      <h3 className="mt-1.5 text-[18px] font-medium leading-[1.3] tracking-[-0.02em] text-foreground transition-colors group-hover:text-[var(--accent-text)]">
                        {article.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] leading-[1.55] text-muted">
                        {article.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Contributors */}
            <section id="contributors" className="flex scroll-mt-[60px] flex-col justify-center bg-workspace md:min-h-[calc(100svh-60px)]">
              <div className="mx-auto w-full max-w-[1180px] px-5 py-12 sm:px-8 sm:py-14">
                <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.028em] text-foreground sm:text-[36px]">
                      Contributors
                    </h2>
                    <p className="mt-2 max-w-[560px] text-[15px] leading-[1.6] text-muted">
                      Built in the open under the MIT License by developers contributing fixes, platform builds, and documentation.
                    </p>
                  </div>
                  <a
                    href={`${repoUrl}/graphs/contributors`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="surface-btn inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-[7px] px-3.5 text-[13px] font-medium whitespace-nowrap sm:self-auto"
                  >
                    <GitHubIcon size={14} />
                    <span>Contribute on GitHub</span>
                  </a>
                </div>

                <div className="section-tray">
                  <div className="section-head">
                    <span>hemanshulabs/Sidenote</span>
                    <span className="tabular-nums">{contributors.length} contributors</span>
                  </div>
                  <div className="section-body grid gap-1 p-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {contributors.map(contributor => (
                      <ContributorCard key={contributor.login} contributor={contributor} />
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* FAQ */}
            <section id="faq" className="flex scroll-mt-[60px] flex-col justify-center bg-workspace md:min-h-[calc(100svh-60px)]">
              <div className="mx-auto w-full max-w-[1180px] px-5 py-12 sm:px-8 sm:py-14">
                <div className="mb-8">
                  <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.028em] text-foreground sm:text-[36px]">
                    Questions &amp; answers
                  </h2>
                </div>
                <div className="section-tray">
                  <div className="section-head">
                    <span>Common questions</span>
                    <span className="tabular-nums">{landingFaq.length}</span>
                  </div>
                  <div className="section-body divide-y divide-[var(--border-subtle)] px-5">
                    {landingFaq.map(item => (
                      <details key={item.q} className="group">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] font-medium text-foreground transition-colors hover:text-[var(--accent-text)]">
                          {item.q}
                          <ChevronDown
                            size={15}
                            className="shrink-0 text-muted transition-transform duration-150 ease-[var(--ease-out)] motion-reduce:transition-none group-open:rotate-180"
                          />
                        </summary>
                        <p className="max-w-[760px] pb-5 text-[13.5px] leading-[1.65] text-muted">{item.a}</p>
                      </details>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Bottom CTA */}
            <section className="flex flex-col justify-center bg-workspace md:min-h-[calc(100svh-360px)]">
              <div className="mx-auto w-full max-w-[1180px] px-5 py-14 sm:px-8 sm:py-16">
                <div className="section-tray">
                  <div className="section-body flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
                    <div className="flex items-start gap-4">
                      <span className="mt-0.5 inline-block size-10 shrink-0" aria-hidden="true">
                        <img src={logoSrc} alt="" width={40} height={40} className="brand-mark" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="text-[22px] font-medium leading-[1.2] tracking-[-0.025em] text-foreground sm:text-[26px]">
                          Start with your next interview
                        </h2>
                        <p className="mt-1.5 max-w-[460px] text-[14px] leading-[1.6] text-muted">
                          Set up Sidenote on Windows, macOS, or Linux and prepare your brief before your call.
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={openDownload}
                        className="primary-btn inline-flex h-10 items-center gap-2 rounded-[7px] px-5 text-[14px] font-medium whitespace-nowrap"
                      >
                        <span>Download Sidenote</span>
                        <ArrowRight size={14} />
                      </button>
                      <a
                        href={updates.release?.notes ?? releaseUrl + '/latest'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="surface-btn inline-flex h-10 items-center gap-2 rounded-[7px] px-4.5 text-[14px] font-medium whitespace-nowrap"
                      >
                        <span>Release notes</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="bg-workspace">
        <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
          <div className="grid gap-10 py-12 sm:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))] sm:py-14">
            <div className="min-w-0 space-y-3.5">
              <button
                type="button"
                onClick={() => openLanding()}
                className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-foreground"
              >
                <span className="inline-block size-[22px] shrink-0" aria-hidden="true">
                  <img src={logoSrc} alt="" width={22} height={22} className="brand-mark" />
                </span>
                <span className="-translate-y-[0.5px] leading-none">Sidenote</span>
              </button>
              <p className="max-w-[300px] text-[13.5px] leading-[1.6] text-muted">
                Local-first interview assistant for Windows, macOS, and Linux. Built for sessions where AI assistance is permitted.
              </p>
              <p className="inline-flex items-center gap-2 text-[12.5px] tabular-nums text-muted">
                <span className="size-[6px] rounded-[2px] bg-[var(--ready)]" aria-hidden="true" />
                {updates.release ? `${updates.release.tag} · Windows · macOS · Linux` : 'Windows · macOS · Linux'}
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Product</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li><button type="button" onClick={() => openLanding()} className="transition-colors hover:text-foreground">Overview</button></li>
                <li><button type="button" onClick={() => openLanding('#session-flow')} className="transition-colors hover:text-foreground">Workflow</button></li>
                <li><button type="button" onClick={() => openLanding('#features')} className="transition-colors hover:text-foreground">Features</button></li>
                <li><button type="button" onClick={() => openDocs()} className="transition-colors hover:text-foreground">Docs</button></li>
                <li><button type="button" onClick={openDownload} className="transition-colors hover:text-foreground">Download</button></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Releases</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li><a href={updates.release?.notes ?? releaseUrl + '/latest'} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">Release notes</a></li>
                <li><a href={releaseUrl} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">All releases</a></li>
                <li><button type="button" onClick={openDownload} className="transition-colors hover:text-foreground">Installers</button></li>
              </ul>
            </div>

            <div>
              <h3 className="text-[13px] font-medium text-foreground">Project</h3>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-muted">
                <li><a href={repoUrl} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">GitHub repository</a></li>
                <li><button type="button" onClick={() => openLanding('#contributors')} className="transition-colors hover:text-foreground">Contributors</button></li>
                <li><a href={`${repoUrl}/issues`} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">Report an issue</a></li>
                <li><a href="https://github.com/sponsors/hemanshulabs" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-foreground">Sponsor hemanshulabs</a></li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-[13px] text-muted">
              Sidenote by hemanshulabs · MIT License
            </p>
            <div className="flex items-center gap-1.5">
              <Tooltip label="GitHub">
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub repository"
                  className="grid size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
                >
                  <GitHubIcon size={16} />
                </a>
              </Tooltip>
              <Tooltip label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
                <button
                  type="button"
                  onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="grid size-8 place-items-center rounded-[7px] text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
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
        onNavigate={handleNavigate}
        onToggleTheme={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))}
      />
    </div>
  )
}
