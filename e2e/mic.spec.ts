import { expect, test } from '@playwright/test'

test('test microphone is opt-in, uses the answer pipeline and stops on hide and end', async ({ page }) => {
  await page.addInitScript(() => {
    const mic = { kind: 'microphone', stamp: 'synthetic-input', pid: 0 }
    let phase = 'idle'
    let generations = 0
    const prompts = [
      'How have you used SQL?',
      'How does a database lock work?',
      null,
      'Could you explain how a database lock works?',
      'How does a database lock work without a timeout?',
      'How does a transaction work?',
      'Repeat that.',
      'Why?',
    ]
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string, args: {
          source?: typeof mic; consent?: boolean; action?: string; input?: string
          prompt?: { question: string; model: string; candidateFacts: string[] }
        }) => {
          if (cmd === 'auth_restore') return 'demo@example.invalid'
          if (cmd === 'workspace_load') return { meetings: [], preferences: null }
          if (cmd === 'model_status') return { answers: true, speech: true, running: false }
          if (cmd === 'runtime_info') return { audioCapture: true, platform: 'windows', version: 'test' }
          if (cmd === 'audio_sources') return []
          if (cmd === 'test_microphones') return [[mic, 'Synthetic input']]
          if (cmd === 'groq_slots') return [1]
          if (cmd === 'plugin:window|inner_size') return { width: 1120, height: 760 }
          if (cmd === 'plugin:window|outer_position') return { x: 0, y: 0 }
          if (cmd === 'audio_control' || cmd === 'audio_status') {
            if (args?.action === 'test_mic') {
              if (!args.consent || args.source?.stamp !== mic.stamp) throw Error('permission')
              phase = 'live'
            }
            if (args?.action === 'pause') phase = 'paused'
            if (args?.action === 'resume') phase = 'live'
            if (args?.action === 'stop') phase = 'idle'
            document.documentElement.dataset.capture = phase
            return { phase, source: phase === 'idle' ? null : mic, level: 50, speech: true,
              question: phase === 'live' ? prompts[Number(document.documentElement.dataset.sample ?? 0)] : null, error: null }
          }
          if (cmd === 'generate_answer') {
            const count = ++generations
            const previous = JSON.parse(args.input ?? '{}').recent
            if (count === 8 && previous?.draft !== 'Local synthetic result 7.') throw Error('missing_context')
            if (count === 9 && previous) throw Error('unexpected_context')
            document.documentElement.dataset.generations = String(count)
            if (count === 6) throw Error('answer_unavailable')
            if (count === 4) await new Promise<void>(resolve => {
              window.addEventListener('release-synthetic-answer', () => resolve(), { once: true })
            })
            return 'Local synthetic result ' + count + '.'
          }
          if (cmd === 'cloud_answer') {
            document.documentElement.dataset.cloud = 'called'
            if (args.consent && args.prompt?.model === '120b' && args.prompt.question === 'How have you used SQL?'
              && args.prompt.candidateFacts.length) return 'Cloud synthetic result.'
          }
          return null
        },
      },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const html = page.locator('html')
  await page.getByRole('main').getByRole('button', { name: 'Audio sources' }).click()
  await button('Test overlay').click()
  await button('Test microphone').click()
  await expect(button('Start microphone')).toBeDisabled()
  await page.getByRole('combobox', { name: 'Test microphone' }).selectOption('synthetic-input')
  await expect(html).not.toHaveAttribute('data-capture')
  await button('Start microphone').click()
  await expect(page.getByRole('meter', { name: 'Microphone level' })).toBeVisible()
  await expect(page.getByText(/I built SQL pipelines/)).toBeVisible()
  await expect(html).not.toHaveAttribute('data-generations')
  const sample = (index: number) => html.evaluate((el, value) => { el.dataset.sample = String(value) }, index)
  const draft = (index: number) => page.getByText('Local synthetic result ' + index + '.')
  await sample(1)
  await expect(draft(1)).toBeVisible()
  await sample(2)
  await expect(draft(1)).toHaveCount(0)
  await sample(3)
  await expect(page.getByText('Could you explain how a database lock works?')).toBeVisible()
  await expect(draft(1)).toBeVisible()
  await expect(html).toHaveAttribute('data-generations', '1')
  await sample(4)
  await expect(draft(2)).toBeVisible()
  await sample(1)
  await expect(draft(1)).toBeVisible()
  await button('Pause capture').click()
  await expect(html).toHaveAttribute('data-capture', 'paused')
  await button('Resume capture').click()
  await expect(html).toHaveAttribute('data-capture', 'live')
  await expect(draft(3)).toBeVisible()
  await sample(5)
  await expect(html).toHaveAttribute('data-generations', '4')
  await sample(1)
  await expect(draft(3)).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('release-synthetic-answer')))
  await sample(5)
  await expect(draft(5)).toBeVisible()
  await sample(4)
  await expect(html).toHaveAttribute('data-generations', '6')
  await sample(1)
  await expect(draft(3)).toBeVisible()
  await sample(4)
  await expect(draft(7)).toBeVisible()
  await sample(6)
  await expect(page.getByText('Repeat that.')).toBeVisible()
  await expect(draft(7)).toBeVisible()
  await expect(html).toHaveAttribute('data-generations', '7')
  await sample(7)
  await expect(draft(8)).toBeVisible()
  await button('Pause capture').click()
  await expect(html).toHaveAttribute('data-capture', 'paused')
  await button('Resume capture').click()
  await expect(draft(9)).toBeVisible()
  await button('Hide overlay').click()
  await expect(html).toHaveAttribute('data-capture', 'idle')
  await button('Show overlay').click()
  await sample(0)
  await page.getByRole('combobox', { name: 'Test answer model' }).selectOption('120b')
  await expect(html).not.toHaveAttribute('data-cloud')
  await button('Allow Groq and start microphone').click()
  await expect(page.getByText('Cloud synthetic result.')).toBeVisible()
  await button('End').click()
  await expect(html).toHaveAttribute('data-capture', 'idle')
  await expect(button('Test overlay')).toBeVisible()
})
