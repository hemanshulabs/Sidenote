import { test, expect } from '@playwright/test'

test('simulated desktop capture requires consent, shows levels and stops on overlay end', async ({ page }) => {
  await page.addInitScript(() => {
    const source = { pid: 321, kind: 'zoom', stamp: 'fixture' }
    let phase = 'idle'
    const shortcuts = new Map<string, { onmessage: (event: { state: string }) => void }>()
    window.addEventListener('test-key', event => shortcuts.get((event as CustomEvent).detail)?.onmessage({ state: 'Pressed' }))
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string, args: {
          input?: string
          stream?: { onmessage: (text: string) => void }
          action?: string; consent?: boolean; source?: typeof source
          value?: { size: { width: number; height: number } } | boolean
          shortcuts?: string[]
          handler?: { onmessage: (event: { state: string }) => void }
        }) => {
          if (cmd === 'plugin:window|set_skip_taskbar') document.documentElement.dataset.skipped = String(args.value)
          if (args?.shortcuts) {
            for (const key of args.shortcuts) {
              if (args.handler) shortcuts.set(key, args.handler)
              else shortcuts.delete(key)
            }
            document.documentElement.dataset.shortcuts = String(shortcuts.size)
          }
          if (cmd === 'auth_restore') return 'demo@example.invalid'
          if (cmd === 'workspace_load') return { meetings: [], preferences: null }
          if (cmd === 'model_status') return { answers: true, speech: true, running: false, progress: null }
          if (cmd === 'generate_answer') {
            if (!args.input?.includes('Built SQL reports.')) throw Error('missing evidence')
            args.stream?.onmessage('I build reports')
            return new Promise(resolve => window.addEventListener('finish-answer',
              () => resolve('I use SQL for reports.'), { once: true }))
          }
          if (cmd === 'cancel_answer') document.documentElement.dataset.cancelled = 'true'
          if (cmd === 'runtime_info') return { audioCapture: true, platform: 'windows', version: 'test' }
          if (cmd === 'audio_sources') return [source]
          if (cmd === 'audio_control' || cmd === 'audio_status') {
            if (args?.action === 'start') {
              if (!args.consent || args.source?.stamp !== source.stamp) throw new Error('permission')
              phase = 'starting'
            } else if (args?.action === 'stop') phase = 'idle'
            else if (args?.action === 'pause') phase = 'paused'
            else if (args?.action === 'resume' || phase === 'starting') phase = 'live'
            return { phase, question: phase === 'live' ? 'How do you build SQL reports?' : null, speech: true, source: phase === 'idle' ? null : source, level: phase === 'live' ? 34 : 0, error: null }
          }
          if (cmd === 'plugin:window|inner_size') return { width: 1120, height: 760 }
          if (cmd === 'plugin:window|set_shadow') document.documentElement.dataset.shadow = String(args.value)
          if (cmd === 'plugin:window|set_size' && typeof args.value === 'object') {
            const { width, height } = args.value.size
            document.documentElement.dataset.requestedSize = width + 'x' + height
          }
          if (cmd === 'plugin:window|outer_position') return { x: 0, y: 0 }
          if (cmd === 'plugin:window|is_maximized') return false
          return null
        },
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByRole('main').getByRole('button', { name: 'Audio sources' }).click()
  await page.getByRole('radio', { name: /Zoom/ }).check()
  await expect(button('Start capture')).toBeDisabled()
  await page.getByRole('checkbox').check()
  await button('Start capture').click()
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '34')
  await button('Pause').click()
  await expect(page.getByRole('meter')).toHaveCount(0)
  await button('Resume').click()
  await expect(page.getByRole('meter')).toBeVisible()
  await button('Back to Meetings').click()
  await button('New meeting').click()
  for (const [label, value] of Object.entries({
    'Job role': 'Engineer', 'Job description': 'Build products', 'Required skills': 'SQL',
    'Required experience': 'Two years',
  })) await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByLabel('Import resume').setInputFiles({
    name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from('Built SQL reports.'),
  })
  await button('Save meeting').click()
  await expect(button('Local AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Cloud AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Activate')).toBeDisabled()
  await button('Local AI').click()
  await button('Activate').click()
  await expect(page.getByText('I build reports', { exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-shadow', 'false')
  await expect(page.locator('html')).toHaveAttribute('data-skipped', 'true')
  const toggle = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('test-key', { detail: 'Ctrl+Shift+F9' })))
  await expect(page.getByText('How do you build SQL reports?')).toBeVisible()
  await expect(button('Reading settings')).toHaveCount(0)
  await expect(button('Edit question')).toHaveCount(0)
  await expect(button('Edit answer')).toHaveCount(0)
  await toggle()
  await expect(button('Show overlay')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-cancelled', 'true')
  await page.evaluate(() => window.dispatchEvent(new Event('finish-answer')))
  await expect(page.getByText('I use SQL for reports.')).toHaveCount(0)
  await toggle()
  await expect(button('Hide overlay')).toBeVisible()
  await expect(page.getByText('I build reports', { exact: true })).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('finish-answer')))
  await expect(page.getByText('I use SQL for reports.')).toBeVisible()
  await page.setViewportSize({ width: 360, height: 200 })
  const requestedSize = () => page.locator('html').getAttribute('data-requested-size')
  const height = async () => Number((await requestedSize())?.split('x')[1])
  await expect.poll(requestedSize).toMatch(/^360x\d+$/)
  await expect.poll(height).toBeGreaterThanOrEqual(120)
  await expect(button('End')).toBeInViewport({ ratio: 1 })
  await expect(button('Hide overlay')).toBeInViewport({ ratio: 1 })
  await button('Hide overlay').click()
  await expect.poll(requestedSize).toBe('360x56')
  await page.setViewportSize({ width: 360, height: 56 })
  await expect(button('End')).toBeInViewport({ ratio: 1 })
  await expect(button('Show overlay')).toBeInViewport({ ratio: 1 })
  await expect(button('Stop capture')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('meter')).toBeVisible()
  await button('Pause capture').click()
  await button('Resume capture').click()
  await page.setViewportSize({ width: 1120, height: 760 })
  await button('End').click()
  await expect.poll(requestedSize).toBe('1120x760')
  await expect(page.locator('html')).toHaveAttribute('data-shadow', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-skipped', 'false')
  await expect(page.locator('html')).toHaveAttribute('data-shortcuts', '0')
  await expect(page.getByText('Capture off')).toBeVisible()
  await expect(page.getByRole('meter')).toHaveCount(0)
})
