import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let DownloadPage

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    appType: 'custom',
  })
  const module = await server.ssrLoadModule('/src/components/DownloadPage.tsx')
  DownloadPage = module.DownloadPage
})
after(async () => { await server?.close() })

const tag = 'v1.2.3'
const makeAsset = (label, detail, name) => ({
  label, detail, name, format: '.dmg', size: '10.00 MiB',
  download: 'https://github.com/hemanshulabs/sidenote/releases/download/' + tag + '/' + name,
})
const apple = makeAsset('macOS Apple Silicon', 'M1 – M4 chips', 'Sidenote_1.2.3_aarch64.dmg')
const intel = makeAsset('macOS Intel', 'x86_64 Macs', 'Sidenote_1.2.3_x64.dmg')
const generic = makeAsset('macOS installer', 'Disk image', 'Sidenote_1.2.3.dmg')

function renderMac(assets) {
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { userAgent: 'Macintosh; Intel Mac OS X' },
  })
  try {
    return renderToStaticMarkup(createElement(DownloadPage, {
      release: { tag, date: 'Dec 1, 2026', notes: '', assets: { windows: [], macos: assets, linux: [] } },
      failed: false,
      retry: () => {},
    }))
  } finally {
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
  }
}

test('Intel-only release describes the Intel primary installer', () => {
  const html = renderMac([intel])
  assert.ok(html.includes('href="' + intel.download + '"'))
  assert.match(html, /Downloads the Intel \(\.dmg\) installer by default\./)
  assert.doesNotMatch(html, /Downloads the Apple Silicon \(\.dmg\) installer by default\./)
})

test('Apple Silicon primary still has its existing guidance, with or without Intel', () => {
  for (const assets of [[apple], [apple, intel]]) {
    const html = renderMac(assets)
    assert.ok(html.includes('href="' + apple.download + '"'))
    assert.match(html, /Downloads the Apple Silicon \(\.dmg\) installer by default\./)
    if (assets.length === 2) {
      assert.ok(html.includes('href="' + intel.download + '"'))
      assert.match(html, /Using an Intel Mac\?/)
    }
  }
})

test('unidentified or unavailable macOS installers do not claim an architecture-specific default', () => {
  for (const assets of [[generic], []]) {
    const html = renderMac(assets)
    assert.doesNotMatch(html, /Downloads the (Apple Silicon|Intel) \(\.dmg\) installer by default\./)
    assert.match(html, /Drag Sidenote to Applications after opening\./)
  }
})
