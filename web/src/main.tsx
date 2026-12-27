import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/dm-sans'
import './styles.css'

async function render() {
  const root = createRoot(document.getElementById('root')!)
  if (['/login', '/signup'].includes(location.pathname)) {
    const { Login, prepareLogin } = await import('./Login')
    await prepareLogin()
    root.render(<StrictMode><Login /></StrictMode>)
  } else {
    const { App } = await import('./App')
    root.render(<StrictMode><App /></StrictMode>)
  }
}
void render()
