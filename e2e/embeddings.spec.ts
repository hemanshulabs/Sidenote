import { importResume } from './brief'
import { test, expect } from '@playwright/test'

test('the offline encoder gates readiness, restores the saved index and grounds a paraphrase', async ({ page, baseURL }) => {
  test.setTimeout(90000)
  const external: string[] = []
  const modelRequests: string[] = []
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== baseURL) {
      external.push(route.request().resourceType())
      return route.abort()
    }
    if (url.pathname.endsWith('.onnx')) modelRequests.push(url.pathname)
    return route.continue()
  })
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  let saved: { id: string; brief: object; profile: { revision: string; vectors?: string } } | undefined
  await page.exposeFunction('syntheticWorkspace', async (cmd: string, change: {
    id: string; kind: string; brief: object; profile: { revision: string }; vectors: string; revision: string
  }) => {
    if (cmd === 'workspace_load') return { preferences: null, meetings: saved ? [{ ...saved, version: 1, ended: false }] : [] }
    if (change.kind === 'prepare') saved = { id: change.id, brief: change.brief, profile: change.profile }
    if (change.kind === 'index' && saved && saved.profile.revision === change.revision) {
      await pending
      saved.profile.vectors = change.vectors
    }
  })
  await page.addInitScript(() => {
    const source = { pid: 123, kind: 'zoom', stamp: 'synthetic' }
    const state = { phase: 'live', level: 10, speech: true, source, error: null, question: 'How did you make online payments faster?' }
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string, args: { change?: object; input?: string }) => {
          if (cmd === 'auth_restore') return 'demo@example.invalid'
          if (cmd === 'workspace_load' || cmd === 'workspace_write') return Reflect.get(window, 'syntheticWorkspace')(cmd, args?.change)
          if (cmd === 'runtime_info') return { audioCapture: true, platform: 'windows', version: 'test' }
          if (cmd === 'audio_sources') return [source]
          if (cmd === 'model_status') return { answers: true, speech: true, running: false }
          if (cmd === 'groq_slots') return []
          if (cmd === 'plugin:window|inner_size') return { width: 1120, height: 760 }
          if (cmd === 'plugin:window|outer_position') return { x: 0, y: 0 }
          if (cmd === 'audio_control' || cmd === 'audio_status') return state
          if (cmd === 'generate_answer') {
            const data = JSON.parse(args.input ?? '{}')
            return data.candidateFacts.some((s: string) => s.includes('checkout latency')) &&
              !data.candidateFacts.some((s: string) => s.includes('purchase speed')) &&
              data.jobRequirements.includes('purchase speed') ? 'Grounded synthetic response.' : 'Missing evidence.'
          }
          return null
        },
      },
    })
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await button('New meeting').click()
  for (const [name, value] of Object.entries({
    'Job role': 'Engineer', 'Job description': 'Develop internal tools. Improve ecommerce purchase speed.',
    'Required skills': 'SQL', 'Required experience': 'Two years',
  })) await page.getByLabel(name, { exact: true }).fill(value)
  await importResume(page, 'Led workshops for designers. Reduced credit card checkout latency by caching transaction data.')
  await button('Save meeting').click()
  await button('Local AI').click()
  await expect(button('Activate')).toBeDisabled()
  await page.keyboard.press('Escape')
  const card = page.locator('.meeting-results li').first()
  await expect(card.getByText('Processing')).toBeVisible()
  await expect(card.locator('.animate-spin')).toBeVisible()
  release()
  await expect(card.getByText('Ready')).toBeVisible({ timeout: 40000 })
  expect(saved?.profile.vectors?.length).toBeGreaterThan(384)
  expect(modelRequests).toHaveLength(1)
  await page.reload()
  await expect(page.getByRole('button', { name: /Engineer.*Ready/ })).toBeVisible()
  expect(modelRequests).toHaveLength(1)
  await page.getByRole('main').getByRole('button', { name: 'Audio sources' }).click()
  await page.getByRole('radio', { name: /Zoom/ }).check()
  await page.getByRole('checkbox').check()
  await button('Start capture').click()
  await expect(page.getByRole('meter')).toBeVisible()
  await button('Back to Meetings').click()
  await page.getByRole('button', { name: /Engineer.*Ready/ }).click()
  await button('Local AI').click()
  await button('Activate').click()
  await expect(page.getByText('Grounded synthetic response.')).toBeVisible({ timeout: 30000 })
  expect(external).toEqual([])
})
