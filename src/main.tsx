import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import './styles.css'
import { FirstRun } from './features/FirstRun'
import { getRuntimeInfo } from './lib/runtime'
import { App } from './App'
import { initializeWorkspace } from './features/meetings/meetings'

// File drops are handled by the resume field. Never navigate away from the app.
for (const event of ['dragover', 'drop'] as const) {
  window.addEventListener(event, e => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })
}

const root = createRoot(document.getElementById('root')!)
async function start() {
  try {
    if ((await getRuntimeInfo())?.firstRun) {
      root.render(<FirstRun onComplete={() => void openWorkspace()} />)
      return
    }
    await openWorkspace()
  } catch {
    showError()
  }
}
async function openWorkspace() {
  try {
    await initializeWorkspace()
    root.render(<StrictMode><App /></StrictMode>)
  } catch {
    showError()
  }
}
function showError() {
    root.render(<main className="grid h-dvh place-content-center gap-3 text-center">
      <p role="alert">We couldn’t open your workspace. Check that you’re using the same Windows account and try again.</p>
      <button type="button" className="rounded-lg border p-2" onClick={() => void start()}>Retry</button>
    </main>)
}
void start()
