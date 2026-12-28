import { useCallback, useEffect, useRef, useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { accountAction, observeAccount, useAccount } from './lib/account'
import { DesktopLogin } from './features/DesktopLogin'
import { SplitShell } from './features/SplitShell'
import { StartupFrame } from './features/StartupFrame'
import { Button } from './components/ui/button'
import { LaunchScreen } from './components/LaunchScreen'
import { FirstRun } from './features/FirstRun'
import { getRuntimeInfo } from './lib/runtime'
import { App } from './App'
import { initializeWorkspace } from './features/meetings/meetings'

async function waitForRenderedAssets(): Promise<void> {
  // Wait for custom fonts so zero FOUT shifts happen once the loader lifts
  const fontsTask = document.fonts?.ready.catch(() => {}) ?? Promise.resolve()

  // Wait for two paint frames so App / FirstRun layout & DOM images exist
  await new Promise<void>(resolve =>
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())),
  )

  const imgs = Array.from(document.querySelectorAll('img'))
  const imgTasks = imgs.map(img => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve()
    return new Promise<void>(resolve => {
      const finish = () => resolve()
      img.addEventListener('load', finish, { once: true })
      img.addEventListener('error', finish, { once: true })
      window.setTimeout(finish, 1800)
    })
  })

  // Cap font wait safely so a slow/blocked font never traps the user behind the loader
  const timeout = new Promise<void>(resolve => window.setTimeout(resolve, 2500))
  await Promise.race([Promise.all([fontsTask, ...imgTasks]), timeout])

  // One final paint frame so decoded assets are fully composited behind the overlay
  await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()))
}

type Phase = 'loading' | 'firstrun' | 'welcome' | 'app' | 'error'
const welcomeKey = 'sidenote.welcome.v1'
const onboardingVideos = [
  '/video/processor.webm?v=2',
  '/video/artificial-intelligence.webm?v=2',
  '/video/safe.webm?v=2',
] as const

function OnboardingMedia({ step }: { step: number }) {
  const refs = useRef<Array<HTMLVideoElement | null>>([])
  const activeIndex = Math.max(0, Math.min(onboardingVideos.length - 1, step))

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cleanups: Array<() => void> = []

    refs.current.forEach((video, index) => {
      if (!video) return
      if (index === activeIndex) {
        const start = () => {
          try {
            video.currentTime = 0
          } catch {
            // Video metadata may still be loading.
          }
          if (!reduced) void video.play().catch(() => {})
        }
        if (video.readyState >= 2) {
          start()
        } else {
          video.addEventListener('canplay', start, { once: true })
          cleanups.push(() => video.removeEventListener('canplay', start))
        }
      } else {
        video.pause()
      }
    })

    return () => cleanups.forEach(fn => fn())
  }, [activeIndex])

  return (
    <div className="relative aspect-square w-[48%] max-w-[232px] select-none">
      {onboardingVideos.map((src, index) => {
        const active = index === activeIndex
        return (
          <video
            key={src}
            ref={el => { refs.current[index] = el }}
            src={src}
            preload="auto"
            muted
            playsInline
            style={{
              filter:
                'drop-shadow(0 16px 32px rgba(0, 0, 0, 0.3)) drop-shadow(0 4px 12px rgba(0, 0, 0, 0.18))',
            }}
            className={
              'absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ' +
              (active ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0')
            }
          />
        )
      })}
    </div>
  )
}

export function BootRoot() {
  const desktop = isTauri()
  const previewOnboarding = import.meta.env.DEV && import.meta.env.VITE_PREVIEW_ONBOARDING === '1'
  const signedIn = useAccount(state => !!state.email)
  const [checked, setChecked] = useState(!desktop || previewOnboarding)
  const [phase, setPhase] = useState<Phase>(previewOnboarding ? 'firstrun' : 'loading')
  const [onboardingStep, setOnboardingStep] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [assetsReady, setAssetsReady] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const hideSplash = useCallback(() => setShowSplash(false), [])
  const restoring = useRef(false)
  const authorized = previewOnboarding || (checked && (!desktop || signedIn))

  useEffect(() => {
    if (!desktop || previewOnboarding) return
    if (!restoring.current) {
      restoring.current = true
      void accountAction('restore').then(() => setChecked(true))
    }
    return observeAccount()
  }, [desktop, previewOnboarding])

  useEffect(() => {
    if (!authorized || previewOnboarding) return
    let active = true
    async function start() {
      try {
        const info = await getRuntimeInfo()
        if (!active) return
        if (info?.firstRun) {
          setPhase('firstrun')
          return
        }
        // Windows owns local setup and SQLite. Other platforms have no model installer.
        if (info?.platform === 'macos' || info?.platform === 'linux') {
          let seen = false
          try { seen = localStorage.getItem(welcomeKey) === '1' } catch { /* Storage is optional. */ }
          setPhase(seen ? 'app' : 'welcome')
          return
        }
        await initializeWorkspace()
        if (active) setPhase('app')
      } catch {
        if (active) setPhase('error')
      }
    }
    void start()
    return () => { active = false }
  }, [authorized, attempt, previewOnboarding])

  function retry() {
    setPhase('loading')
    setAttempt(value => value + 1)
  }

  const ready = checked && (!authorized || phase !== 'loading')
  useEffect(() => {
    if (!ready || !showSplash) return
    let cancelled = false
    void waitForRenderedAssets().then(() => {
      if (!cancelled) setAssetsReady(true)
    })
    return () => { cancelled = true }
  }, [ready, showSplash])

  // Never reuse the previous workspace view after logout or session expiry.
  useEffect(() => useAccount.subscribe((next, previous) => {
    if (previous.email && !next.email) setPhase('loading')
  }), [])

  const showOnboardingMedia = authorized && phase === 'firstrun'
  const showSplit =
    (checked && !authorized) ||
    (authorized && (phase === 'firstrun' || phase === 'welcome'))

  return (
    <>
      {showSplit && (
        <SplitShell
          rightContent={showOnboardingMedia ? <OnboardingMedia step={onboardingStep} /> : undefined}
        >
          {checked && !authorized ? (
            <DesktopLogin />
          ) : phase === 'firstrun' ? (
            <FirstRun onComplete={retry} onStepChange={setOnboardingStep} />
          ) : (
            <FirstRun
              welcomeOnly
              onComplete={() => {
                try { localStorage.setItem(welcomeKey, '1') } catch { /* Show welcome again next time. */ }
                setPhase('app')
              }}
            />
          )}
        </SplitShell>
      )}
      {authorized && phase === 'app' && <App />}
      {authorized && phase === 'error' && (
        <StartupFrame label="Workspace">
          <div className="flex flex-col items-center gap-4 p-6 text-center">
            <p role="alert">We couldn’t open your workspace. Check that you’re using the same computer account and try again.</p>
            <Button onClick={retry}>Retry</Button>
          </div>
        </StartupFrame>
      )}
      {showSplash && <LaunchScreen ready={assetsReady} onDone={hideSplash} />}
      {!showSplash && !ready && <div role="status" className="grid h-dvh place-items-center bg-workspace text-xs text-muted-foreground">Opening Sidenote…</div>}
    </>
  )
}
