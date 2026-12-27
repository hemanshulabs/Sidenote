export type AppTheme = 'dark' | 'light'

// Dark theme uses the light mark on dark; light theme uses the dark mark on light.
export function getLogoSrc(theme: AppTheme) {
  return theme === 'dark' ? '/light-img.png' : '/dark-img.png'
}

export function applyFavicon(theme: AppTheme) {
  if (typeof document === 'undefined') return
  const folder = theme === 'dark' ? '/light-favicon' : '/dark-favicon'

  const setLink = (selector: string, attrs: Record<string, string>) => {
    let el = document.querySelector<HTMLLinkElement>(selector)
    if (!el) {
      el = document.createElement('link')
      document.head.appendChild(el)
    }
    for (const [key, value] of Object.entries(attrs)) {
      el.setAttribute(key, value)
    }
  }

  setLink('link[rel="icon"][data-theme-icon="ico"]', {
    rel: 'icon',
    'data-theme-icon': 'ico',
    href: `${folder}/favicon.ico?v=2`,
    sizes: 'any',
  })
  setLink('link[rel="icon"][data-theme-icon="32"]', {
    rel: 'icon',
    'data-theme-icon': '32',
    type: 'image/png',
    sizes: '32x32',
    href: `${folder}/favicon-32x32.png?v=2`,
  })
  setLink('link[rel="icon"][data-theme-icon="16"]', {
    rel: 'icon',
    'data-theme-icon': '16',
    type: 'image/png',
    sizes: '16x16',
    href: `${folder}/favicon-16x16.png?v=2`,
  })
  setLink('link[rel="apple-touch-icon"]', {
    rel: 'apple-touch-icon',
    sizes: '180x180',
    href: `${folder}/apple-touch-icon.png?v=2`,
  })
  setLink('link[rel="manifest"]', {
    rel: 'manifest',
    href: `${folder}/site.webmanifest`,
  })
}
