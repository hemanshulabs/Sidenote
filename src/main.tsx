import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import './styles.css'
import { BootRoot } from './BootRoot'

// File drops are handled by the resume field. Never navigate away from the app.
for (const event of ['dragover', 'drop'] as const) {
  window.addEventListener(event, e => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BootRoot />
  </StrictMode>,
)
