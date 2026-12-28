import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'

async function render() {
  const root = createRoot(document.getElementById('root')!)
  const accountRoute = ['/login', '/signup'].includes(location.pathname)
  if (accountRoute && document.body.hasAttribute('data-desktop-auth')) {
    const { Login, prepareLogin } = await import('./Login')
    await prepareLogin()
    root.render(<StrictMode><Login /></StrictMode>)
  } else {
    if (accountRoute) history.replaceState(null, '', '/')
    const { App } = await import('./App')
    root.render(<StrictMode><App /></StrictMode>)
  }
}
void render()
