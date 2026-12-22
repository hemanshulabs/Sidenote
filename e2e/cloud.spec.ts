import { test, expect } from '@playwright/test'

test('Groq requires consent, uses all saved keys in order and falls back locally', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0
    const source = { pid: 10, kind: 'zoom', stamp: 'fixture' }
    let phase = 'idle'
    let question: string | null = null
    window.addEventListener('next-question', event => {
      question = (event as CustomEvent<string>).detail
    })
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string, args: { action?: string; consent?: boolean; slots?: number[]; prompt?: unknown }) => {
          if (cmd === 'workspace_load') return { meetings: [], preferences: null }
          if (cmd === 'runtime_info') return { audioCapture: true, platform: 'windows', version: 'test' }
          if (cmd === 'audio_sources') return [source]
          if (cmd === 'groq_slots') return [1, 3, 5]
          if (cmd === 'model_status') return { answers: false, speech: true, running: false, progress: null }
          if (cmd === 'plugin:window|inner_size') return { width: 1120, height: 760 }
          if (cmd === 'plugin:window|outer_position') return { x: 0, y: 0 }
          if (cmd === 'audio_control') {
            if (args.action === 'start') phase = 'live'
            else if (args.action === 'stop') phase = 'idle'
            return { phase, level: phase === 'live' ? 25 : 0, question, speech: true, source: phase === 'idle' ? null : source, error: null }
          }
          if (cmd === 'audio_status') return { phase, level: phase === 'live' ? 25 : 0, question, speech: true, source: phase === 'idle' ? null : source, error: null }
          if (cmd === 'cloud_answer') {
            document.documentElement.dataset.cloudCalls = String(++calls)
            if (!args.consent || args.slots?.join() !== '1,3,5') throw Error('synthetic')
            const prompt = args.prompt as { question: string; candidateFacts: string[] }
            if (calls === 1) {
              if (!prompt.question.startsWith('Tell me about your background')) throw Error('synthetic')
              return 'Cloud opening.'
            }
            if (calls === 2 && JSON.stringify(prompt) === JSON.stringify({ question: 'SQL?', candidateFacts: ['Built SQL reports.'] })) {
              return 'Synthetic suggestion.'
            }
            throw Error('synthetic')
          }
          if (cmd === 'generate_answer') throw Error('synthetic')
          return null
        },
      },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByRole('main').getByRole('button', { name: 'Audio sources' }).click()
  await page.getByRole('radio', { name: /Zoom/ }).check()
  await page.getByRole('checkbox').check()
  await button('Start capture').click()
  await expect(page.getByRole('meter')).toBeVisible()
  await button('Back to Meetings').click()
  await button('New meeting').click()
  for (const [label, value] of Object.entries({
    'Job role': 'Engineer', 'Job description': 'Build products', 'Required skills': 'SQL',
    'Required experience': 'Two years', 'Resume': 'Built SQL reports.\nLed onboarding.',
  })) await page.getByLabel(label, { exact: true }).fill(value)
  await button('Save meeting').click()
  await expect(button('Local AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Cloud AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Activate')).toBeDisabled()
  await button('Cloud AI').click()
  await expect(page.getByRole('dialog').getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByText(/Allow Sidenote to send/)).toBeVisible()
  await button('Local AI').click()
  await expect(button('Allow & activate')).toHaveCount(0)
  await button('Cloud AI').click()
  await button('Allow & activate').click()
  await expect(page.getByRole('main', { name: 'Meeting overlay' })).toBeVisible()
  await expect(button('Reading settings')).toHaveCount(0)
  await expect(button('Edit question')).toHaveCount(0)
  await expect(button('Edit answer')).toHaveCount(0)
  await expect(page.getByText('Cloud opening.')).toBeVisible()
  await expect(page.locator('.overlay-ai-status')).toHaveText('Groq draft')
  await expect(page.locator('html')).toHaveAttribute('data-cloud-calls', '1')
  for (const next of ['SQL?', 'Other?']) {
    await page.evaluate(value => window.dispatchEvent(new CustomEvent('next-question', { detail: value })), next)
    await expect(page.getByText(next === 'SQL?' ? 'Synthetic suggestion.' : 'Resume only')).toBeVisible()
  }
  await expect(page.locator('html')).toHaveAttribute('data-cloud-calls', '3')
})
