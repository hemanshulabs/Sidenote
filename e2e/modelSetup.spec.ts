import { test, expect } from '@playwright/test'

test('retry setup, show progress, then enable local AI in the open meeting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let phase = 'offline'
  await page.exposeFunction('modelTest', (cmd: string) => {
    if (cmd === 'auth_restore') return 'demo@example.invalid'
    if (cmd === 'groq_slots') return []
    if (cmd === 'workspace_load') return { meetings: [], preferences: null }
    if (cmd === 'setup_models') phase = 'installing'
    if (cmd === 'model_status') return {
      speech: phase !== 'offline', answers: phase === 'ready', progress: 52, running: phase === 'installing',
    }
    return null
  })
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, 'modelTest'),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Retry setup').click()
  await expect(page.getByText(/Current package 52%/)).toBeVisible()
  await button('New meeting').click()
  for (const [label, value] of Object.entries({
    'Job role': 'Analyst', 'Job description': 'Reporting', 'Required skills': 'SQL',
    'Required experience': 'Three years',
  })) await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByLabel('Import resume').setInputFiles({
    name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('Built reports.'),
  })
  await button('Save meeting').click()
  await expect(button('Local AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Cloud AI')).toHaveAttribute('aria-pressed', 'false')
  await expect(button('Activate')).toBeDisabled()
  await button('Local AI').click()
  await expect(page.getByText(/Until Local AI/)).toBeVisible()
  await button('Cloud AI').click()
  await expect(page.getByText(/Set up Groq in Preferences/)).toBeVisible()
  await expect(button('Activate')).toBeDisabled()
  await button('Local AI').click()
  phase = 'ready'
  await expect(page.getByText('Questions and answers stay on this device.')).toBeVisible()
  // The real local encoder also needs to finish indexing the synthetic brief.
  await expect(button('Activate')).toBeEnabled({ timeout: 20000 })
  await page.keyboard.press('Escape')
  await button('Settings').click()
  await page.getByRole('tab', { name: 'Preferences' }).click()
  await expect(page.getByText('Models', { exact: true })).toBeVisible()
  await expect(page.getByText('Local models ready')).toHaveCount(0)
  await expect(page.getByText(/English transcription ready/)).toHaveCount(0)
})

test('first launch gates the workspace on checks, installation and consent', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 440 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let signedIn = false
  let firstRun = true
  let installs = 0
  let loads = 0
  const checks: string[] = []
  let ready = false
  await page.exposeFunction('firstLaunch', (cmd: string, args: { accepted?: boolean; check: string }) => {
    if (cmd === 'auth_login') signedIn = true
    if (cmd === 'auth_login' || cmd === 'auth_restore') return signedIn ? 'demo@example.invalid' : null
    if (cmd === 'runtime_info') return { platform: 'windows', audioCapture: true, firstRun }
    if (cmd === 'system_check') {
      checks.push(args.check)
      if (checks.length === 2) throw Error('synthetic')
      return args.check === 'processor' ? 8 : args.check === 'memory' ? 8192 : 10240
    }
    if (cmd === 'workspace_load') {
      loads++
      return { meetings: [], preferences: null }
    }
    if (cmd === 'setup_models') {
      if (++installs === 1) throw Error('synthetic')
    }
    if (cmd === 'model_status') return {
      running: installs === 2 && !ready, progress: 37, speech: ready, answers: ready,
    }
    if (cmd === 'finish_setup') {
      if (!args.accepted || !ready) throw Error('synthetic')
      firstRun = false
    }
    return null
  })
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, 'firstLaunch'),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(button('Log in')).toBeInViewport()
  expect(checks).toHaveLength(0)
  expect(loads).toBe(0)
  await button('Log in').click()
  await expect(page.getByText('Failed')).toBeVisible()
  await expect(page.getByText('Waiting')).toBeVisible()
  const progress = page.getByRole('progressbar', { name: 'System checks' })
  await expect(progress).toHaveAttribute('aria-valuenow', '1')
  await expect(progress).toHaveAttribute('aria-valuemax', '3')
  await expect(page.getByText('Check interrupted')).toBeVisible()
  await button('Retry checks').click()
  await expect(progress).toHaveAttribute('aria-valuenow', '3')
  await expect(page.getByText('System check complete')).toBeVisible()
  await expect(page.getByText('8.0 GiB')).toBeVisible()
  await expect(button('Continue')).toBeInViewport()
  await button('Continue').click()
  expect(installs).toBe(0)
  await button('Install models').click()
  await button('Retry installation').click()
  await expect(page.getByText(/Installing package.*37%/)).toBeVisible()
  ready = true
  await button('Continue').click()
  await expect(button('Done')).toBeDisabled()
  await expect(button('Done')).toBeInViewport()
  expect(loads).toBe(0)
  await page.getByRole('checkbox').check()
  await button('Done').click()
  await page.setViewportSize({ width: 1120, height: 760 })
  await expect(button('New meeting')).toBeVisible()
  expect(firstRun).toBe(false)
  expect(loads).toBe(1)
  await page.reload()
  await expect(button('New meeting')).toBeVisible()
  expect(installs).toBe(2)
  expect(loads).toBe(2)
  expect(checks).toEqual(['processor', 'memory', 'processor', 'memory', 'storage'])
})
