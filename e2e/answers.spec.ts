import { importResume } from './brief'
import { test, expect } from '@playwright/test'

test('the overlay preserves code and safely renders mixed answer formats', async ({ page }) => {
  const example = [
    'I would check the boundary first.',
    '```python', 'def check(x):', '    return x < 10', '```',
    '| Case | Result |', '| --- | --- |', '| 9 | True |', '| 10 | False |',
    '- Check **negative** values', '- Check zero', '',
    '1. Read the input', '2. Check the result',
    '<img src="/fake" onerror="alert(1)">',
  ].join('\n')
  await page.addInitScript(answer => {
    const source = { pid: 10, kind: 'zoom', stamp: 'fixture' }
    let phase = 'idle'
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string, args: { action?: string }) => {
          if (cmd === 'auth_restore') return 'demo@example.invalid'
          if (cmd === 'workspace_load') return { meetings: [], preferences: null }
          if (cmd === 'runtime_info') return { audioCapture: true, platform: 'windows', version: 'test' }
          if (cmd === 'model_status') return { answers: true, speech: true, running: false, progress: null }
          if (cmd === 'audio_sources') return [source]
          if (cmd === 'audio_control') {
            phase = args.action === 'start' ? 'live' : 'idle'
            return { phase, level: 25, question: phase === 'live' ? 'How do you check boundaries?' : null, speech: true, source: phase === 'idle' ? null : source, error: null }
          }
          if (cmd === 'audio_status') {
            return { phase, level: 25, question: phase === 'live' ? 'How do you check boundaries?' : null, speech: true, source: phase === 'idle' ? null : source, error: null }
          }
          if (cmd === 'generate_answer') return answer
          if (cmd === 'plugin:window|inner_size') return { width: 1120, height: 760 }
          if (cmd === 'plugin:window|outer_position') return { x: 0, y: 0 }
          if (cmd === 'plugin:window|is_maximized') return false
          return null
        },
      },
    })
  }, example)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await page.getByRole('main').getByRole('button', { name: 'Audio sources' }).click()
  await page.getByRole('radio', { name: /Zoom/ }).check()
  await page.getByRole('checkbox').check()
  await button('Start capture').click()
  await expect(page.getByRole('meter')).toBeVisible()
  await button('Back to Meetings').click()
  await button('New meeting').click()
  for (const [label, value] of Object.entries({
    'Job role': 'Engineer', 'Job description': 'Build products', 'Required skills': 'Python',
    'Required experience': 'Two years',
  })) await page.getByLabel(label, { exact: true }).fill(value)
  await importResume(page, 'Checked boundary cases in Python.')
  await button('Save meeting').click()
  await button('Local AI').click()
  await button('Activate').click()
  const overlay = page.getByRole('main', { name: 'Meeting overlay' })
  await expect(overlay.locator('pre code')).toHaveJSProperty('textContent', 'def check(x):\n    return x < 10')
  await expect(overlay.getByRole('columnheader')).toHaveCount(2)
  await expect(overlay.getByRole('cell', { name: 'False' })).toBeAttached()
  await expect(overlay.locator('ul li')).toHaveCount(2)
  await expect(overlay.locator('ol li')).toHaveCount(2)
  await expect(overlay.locator('img')).toHaveCount(0)
  await expect(overlay.locator('strong')).toHaveText('negative')
  await expect(button('Edit answer')).toHaveCount(0)
  await expect(button('Reading settings')).toHaveCount(0)
})
