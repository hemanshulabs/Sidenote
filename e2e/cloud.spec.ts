import { importResume } from './brief'
import { test, expect } from '@playwright/test'

test('Groq requires consent, uses all saved keys in order and falls back locally', async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0
    const source = { pid: 10, kind: 'zoom', stamp: 'fixture' }
    let phase = 'idle'
    let question: string | null = null
    // Simulated rejections per question, standing in for the backend trying
    // the ordered slots and stopping at the first key that works.
    const rejected: Record<string, number[]> = {
      'SQL?': [],
      'How does a compiler work?': [1],
      'Explain database transactions?': [1, 3, 5],
    }
    const attempts: string[] = []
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
          if (cmd === 'auth_restore') return 'demo@example.invalid'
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
            const prompt = args.prompt as { question?: string }
            const name = prompt?.question ?? ''
            if (!args.consent || args.slots?.join() !== '1,3,5') throw Error('synthetic')
            if (calls === 1) {
              if (!name.startsWith('Tell me about your background')) throw Error('synthetic')
              return 'Cloud opening.'
            }
            const failures = rejected[name]
            const expectedPrompt = {
              question: name,
              role: 'Engineer',
              jobRequirements: 'SQL / Two years / Build products',
              candidateFacts: name === 'SQL?' ? ['Built SQL reports.'] : [],
              model: '120b',
            }
            if (!failures || JSON.stringify(args.prompt) !== JSON.stringify(expectedPrompt)) throw Error('synthetic')
            for (const slot of args.slots) {
              attempts.push(`${name}#${slot}`)
              document.documentElement.dataset.cloudAttempts = attempts.join()
              if (!failures.includes(slot)) {
                return name === 'How does a compiler work?'
                  ? 'A compiler translates source code into a target language.'
                  : `Suggestion for ${name}`
              }
            }
            throw Error('synthetic')
          }
          if (cmd === 'generate_answer') return 'Local suggestion.'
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
    'Required experience': 'Two years',
  })) await page.getByLabel(label, { exact: true }).fill(value)
  await importResume(page, 'Built SQL reports.\nLed onboarding.')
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
  await page.getByRole('combobox', { name: 'Groq model' }).selectOption('120b')
  await button('Allow & activate').click()
  await expect(page.getByRole('main', { name: 'Meeting overlay' })).toBeVisible()
  await expect(button('Reading settings')).toHaveCount(0)
  await expect(button('Edit question')).toHaveCount(0)
  await expect(button('Edit answer')).toHaveCount(0)
  await expect(page.getByText('Cloud opening.')).toBeVisible()
  await expect(page.locator('.overlay-ai-status')).toHaveText('Groq draft')
  await expect(page.locator('html')).toHaveAttribute('data-cloud-calls', '1')
  for (const [next, answer, tried] of [
    ['SQL?', 'Suggestion for SQL?', 'SQL?#1'],
    ['How does a compiler work?', 'A compiler translates source code into a target language.', 'SQL?#1,How does a compiler work?#1,How does a compiler work?#3'],
    ['Explain database transactions?', 'Local suggestion.', 'SQL?#1,How does a compiler work?#1,How does a compiler work?#3,Explain database transactions?#1,Explain database transactions?#3,Explain database transactions?#5'],
    ['How does a compiler work?', 'A compiler translates source code into a target language.', 'SQL?#1,How does a compiler work?#1,How does a compiler work?#3,Explain database transactions?#1,Explain database transactions?#3,Explain database transactions?#5'],
    ['Explain database transactions?', 'Local suggestion.', 'SQL?#1,How does a compiler work?#1,How does a compiler work?#3,Explain database transactions?#1,Explain database transactions?#3,Explain database transactions?#5'],
  ] as const) {
    await page.evaluate(value => window.dispatchEvent(new CustomEvent('next-question', { detail: value })), next)
    await expect(page.getByText(answer)).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-cloud-attempts', tried)
    if (answer === 'Local suggestion.') await expect(page.locator('.overlay-ai-status')).toHaveText('Local draft')
  }
  await expect(page.locator('html')).toHaveAttribute('data-cloud-calls', '4')
})
