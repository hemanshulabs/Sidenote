import { useCallback, useEffect, useRef, useState } from 'react'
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

export function BootRoot() {
  const [phase, setPhase] = useState<'loading' | 'firstrun' | 'app' | 'error'>('loading')
  const [assetsReady, setAssetsReady] = useState(false)
  const [showSplash, setShowSplash] = useState(true)
  const bootedRef = useRef(false)

  const start = useCallback(async () => {
    setPhase('loading')
    setAssetsReady(false)
    setShowSplash(true)
    try {
      if ((await getRuntimeInfo())?.firstRun) {
        setPhase('firstrun')
        return
      }
      await initializeWorkspace()
      setPhase('app')
    } catch {
      setPhase('error')
    }
  }, [])

  const completeFirstRun = useCallback(async () => {
    setPhase('loading')
    setAssetsReady(false)
    setShowSplash(true)
    try {
      await initializeWorkspace()
      setPhase('app')
    } catch {
      setPhase('error')
    }
  }, [])

  // Once <App /> or <FirstRun /> mounts behind LaunchScreen, wait until fonts, images & paint settle
  useEffect(() => {
    if (phase !== 'app' && phase !== 'firstrun') return
    let cancelled = false
    void waitForRenderedAssets().then(() => {
      if (!cancelled) setAssetsReady(true)
    })
    return () => { cancelled = true }
  }, [phase])

  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    void start()
  }, [start])

  if (phase === 'error') {
    return (
      <main className="grid h-dvh place-content-center gap-3 text-center">
        <p role="alert">We couldn’t open your workspace. Check that you’re using the same Windows account and try again.</p>
        <button type="button" className="rounded-lg border p-2" onClick={() => void start()}>Retry</button>
      </main>
    )
  }

  return (
    <>
      {phase === 'firstrun' && <FirstRun onComplete={() => void completeFirstRun()} />}
      {phase === 'app' && <App />}
      {showSplash && (
        <LaunchScreen
          ready={assetsReady}
          onDone={() => setShowSplash(false)}
        />
      )}
    </>
  )
}
