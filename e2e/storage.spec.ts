import { expect, test } from '@playwright/test'

test('desktop migrates overlay preferences and restores agent, checklist and meeting state', async ({ page }) => {
  const key = 'sidenote.overlay.appearance.v1'
  const meetings = new Map<string, object>()
  let preferences: Record<string, unknown> | null = null
  let rejectDelete = true
  await page.exposeFunction('mockStorage', (command: string, request?: { change: Record<string, unknown> }) => {
    if (command === 'workspace_load') return { meetings: Array.from(meetings.values()), preferences }
    if (command !== 'workspace_write' || !request) return null
    const { kind, id, value, brief, profile } = request.change
    if (kind === 'preferences') preferences = value as Record<string, unknown>
    if (typeof id === 'string') {
      if (kind === 'prepare') meetings.set(id, { id, brief, profile, version: 1, ended: false })
      if (kind === 'delete') {
        if (rejectDelete) throw Error('test failure')
        meetings.delete(id)
      }
    }
    return null
  })
  await page.addInitScript(key => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key, JSON.stringify({ opacity: 43, textSize: 23, extra: 'unused' }))
      sessionStorage.setItem('seeded', 'true')
    }
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, 'mockStorage'),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  }, key)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await expect(button('New meeting')).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull()
  expect(preferences).toMatchObject({ appearance: { opacity: 43, textSize: 23 } })
  expect(JSON.stringify(preferences)).not.toContain('unused')
  await button('Switch to light theme').click()
  await page.keyboard.press('Control+4')
  await expect(page.getByText('1/3')).toBeVisible()
  await page.keyboard.press('Control+1')
  await button('New meeting').click()
  for (const [name, value] of Object.entries({
    'Job role': 'Analyst', 'Job description': 'Reporting', 'Required skills': 'SQL',
    'Required experience': 'Three years', 'Resume': 'Built SQL reports. Led onboarding.',
    'Local memory (optional)': 'Used SQL for synthetic inventory checks.',
  })) await page.getByLabel(name, { exact: true }).fill(value)
  await button('Save meeting').click()
  await expect(button('Activate')).toBeVisible()
  await page.reload()
  await expect(button('Switch to dark theme')).toBeVisible()
  await expect(page.getByText('1/3')).toBeVisible()
  await page.getByRole('button', { name: /Analyst.*Ready/ }).click()
  await page.getByText('Meeting brief', { exact: false }).first().click()
  await page.getByLabel('Search this resume').fill('onboarding')
  await expect(page.getByText('Led onboarding.')).toBeVisible()
  await button('Edit').click()
  const notes = page.getByLabel('Local memory (optional)')
  await expect(notes).toHaveValue('Used SQL for synthetic inventory checks.')
  await notes.fill('')
  await button('Save meeting').click()
  await button('Delete').click()
  await button('Delete meeting').click()
  await expect(page.getByRole('alert')).toContainText('couldn’t delete')
  rejectDelete = false
  await button('Delete meeting').click()
  await expect(button('Delete meeting')).toHaveCount(0)
  await page.getByRole('button', { name: /^past$/i }).click()
  await expect.poll(() => preferences?.tab).toBe('past')
  await page.reload()
  await expect(page.getByText('No past meetings yet')).toBeVisible()
  expect(meetings.size).toBe(0)
})

test('failed workspace open keeps the legacy settings intact until a successful retry', async ({ page }) => {
  const key = 'sidenote.overlay.appearance.v1'
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify({ opacity: 47 }))
    let locked = true
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: async (cmd: string) => {
          if (cmd === 'workspace_load') {
            if (locked) {
              locked = false
              throw Error('synthetic database lock')
            }
            return { meetings: [], preferences: null }
          }
          return null
        },
      },
    })
  }, key)
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('couldn’t open')
  await expect(page.getByRole('button', { name: 'New meeting' })).toHaveCount(0)
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toContain('47')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('button', { name: 'New meeting' })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull()
})
