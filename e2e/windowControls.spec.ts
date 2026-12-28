import { expect, test } from '@playwright/test'

test.use({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', reducedMotion: 'reduce' })

type WindowMock = {
  ready: () => boolean
  pending: () => number
  resize: () => void
  resolve: (index: number, value: boolean) => void
}

test('window controls remain usable when a native action rejects', async ({ page }) => {
  const commands = new Map([
    ['Minimize window', 'plugin:window|minimize'],
    ['Maximize window', 'plugin:window|toggle_maximize'],
    ['Close window', 'plugin:window|close'],
  ])
  const attempts = new Map<string, number>()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))

  await page.exposeFunction('mockWindowInvoke', (command: string) => {
    if (command === 'auth_restore') return 'demo@example.invalid'
    if (command === 'workspace_load') return { meetings: [], preferences: null }
    if (command === 'plugin:window|is_maximized') return false
    if ([...commands.values()].includes(command)) {
      const count = (attempts.get(command) ?? 0) + 1
      attempts.set(command, count)
      if (count === 1) throw new Error('Window action unavailable: ' + command)
    }
    return null
  })
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, 'mockWindowInvoke'),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  await expect(page.locator('.launch-screen')).toHaveCount(0)
  const minimize = page.getByRole('button', { name: 'Minimize window' })
  const maximize = page.getByRole('button', { name: 'Maximize window' })
  const close = page.getByRole('button', { name: 'Close window' })
  await expect(minimize).toHaveText('\uE921')
  await expect(maximize).toHaveText('\uE922')
  await expect(close).toHaveText('\uE8BB')
  await expect(close).toHaveCSS('width', '46px')
  await expect(close).toHaveCSS('font-family', /Segoe Fluent Icons/)
  await close.hover()
  await expect(close).toHaveCSS('background-color', 'rgb(196, 43, 28)')
  await expect(close).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.mouse.move(400, 200)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(minimize).toHaveCSS('color', 'rgba(255, 255, 255, 0.5)')
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(minimize).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(maximize).toHaveCSS('color', 'rgb(26, 26, 26)')
  for (const [name, command] of commands) {
    const button = page.getByRole('button', { name, exact: true })
    await button.click()
    await button.click()
    await expect.poll(() => attempts.get(command)).toBe(2)
  }
  expect(errors).toEqual([])
})

test('maximize control ignores superseded isMaximized responses', async ({ page }) => {
  await page.addInitScript(() => {
    const callbacks = new Map<number, (event: unknown) => void>()
    const pending: Array<(value: boolean) => void> = []
    let resize: ((event: unknown) => void) | undefined
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: (callback: (event: unknown) => void) => {
          const id = callbacks.size + 1
          callbacks.set(id, callback)
          return id
        },
        invoke: async (command: string, args?: { event?: string; handler?: number }) => {
          if (command === 'auth_restore') return 'demo@example.invalid'
          if (command === 'workspace_load') return { meetings: [], preferences: null }
          if (command === 'plugin:event|listen') {
            if (args?.event === 'tauri://resize' && args.handler) resize = callbacks.get(args.handler)
            return args?.handler ?? 0
          }
          if (command === 'plugin:window|is_maximized') return new Promise<boolean>(resolve => pending.push(resolve))
          return null
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      windowMock: {
        ready: () => resize !== undefined,
        pending: () => pending.length,
        resize: () => resize?.({ event: 'tauri://resize', id: 1, payload: { width: 1120, height: 760 } }),
        resolve: (index: number, value: boolean) => pending[index](value),
      },
    })
  })

  await page.goto('/')
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'windowMock') as WindowMock).ready())).toBe(true)
  const initial = await page.evaluate(() => (Reflect.get(window, 'windowMock') as WindowMock).pending())

  // Two quick resizes: the first (older) response resolves after the second.
  await page.evaluate(() => {
    const windowMock = Reflect.get(window, 'windowMock') as WindowMock
    windowMock.resize()
    windowMock.resize()
  })
  await expect.poll(() => page.evaluate(() => (Reflect.get(window, 'windowMock') as WindowMock).pending())).toBe(initial + 2)

  await page.evaluate(index => (Reflect.get(window, 'windowMock') as WindowMock).resolve(index, true), initial + 1)
  await expect(page.getByRole('button', { name: 'Restore window', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Restore window' })).toHaveText('\uE923')

  await page.evaluate(index => (Reflect.get(window, 'windowMock') as WindowMock).resolve(index, false), initial)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await expect(page.getByRole('button', { name: 'Restore window', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Maximize window', exact: true })).toHaveCount(0)
})
