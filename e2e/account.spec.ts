import { expect, test, type Page } from '@playwright/test'

async function desktop(page: Page, handler: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(name => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, name),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  }, handler)
  await page.goto('/')
}

test('desktop cancels, connects, restores, and signs out using IPC only', async ({ page }) => {
  let loads = 0
  let cancel: (() => void) | undefined
  let first = true
  let connected = false
  await page.exposeFunction('mockAccount', async (command: string, args?: { all: boolean }) => {
    if (command === 'workspace_load') {
      loads++
      return { meetings: [], preferences: null }
    }
    if (command === 'auth_login') {
      if (first) {
        first = false
        return new Promise<null>(resolve => { cancel = () => resolve(null) })
      }
      connected = true
    }
    if (command === 'auth_cancel') cancel?.()
    if (command === 'auth_logout' && args?.all) connected = false
    if (command === 'auth_restore' || command === 'auth_login') return connected ? 'demo@example.invalid' : null
    return null
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await desktop(page, 'mockAccount')
  await expect(page.getByRole('heading', { name: 'Sign in to Sidenote' })).toBeVisible()
  await expect(button('New meeting')).toHaveCount(0)
  await button('Log in').click()
  await expect(page.getByRole('heading', { name: 'Finish signing in' })).toBeVisible()
  await button('Cancel').click()
  expect(loads).toBe(0)
  await button('Log in').click()
  await expect(button('demo@example.invalid')).toBeVisible()
  expect(loads).toBe(1)
  await page.reload()
  await button('demo@example.invalid').click()
  await button('Account settings').click()
  await expect(page.getByRole('dialog', { name: 'Account settings' })).toBeVisible()
  await button('Sign out on all devices').click()
  await expect(button('Log in')).toBeVisible()
  await expect(button('New meeting')).toHaveCount(0)
  expect(loads).toBe(2)
  expect(connected).toBe(false)
})

test('account photo and side popover follow the sidebar, theme and session', async ({ page }) => {
  const profile = { provider: 'github', email: 'demo@example.invalid', displayName: 'Demo User', photoUrl: 'https://avatars.githubusercontent.com/u/0' }
  let signedIn = true
  await page.route(profile.photoUrl, route => route.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="9"/></svg>',
  }))
  await page.exposeFunction('profileDemo', (cmd: string, args?: { all: boolean }) => {
    if (cmd === 'auth_restore') return signedIn ? profile : null
    if (cmd === 'auth_logout' && args?.all === false) signedIn = false
    if (cmd === 'workspace_load') return { meetings: [], preferences: null }
    return null
  })
  await desktop(page, 'profileDemo')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const account = button(profile.email)
  const popover = page.getByRole('dialog', { name: 'Sidenote account' })
  await expect(button('Feedback')).toHaveCount(0)
  await expect(button('What’s new')).toHaveCount(0)
  await expect(account.locator('img')).toHaveJSProperty('naturalWidth', 24)
  await expect(account).toContainText(profile.displayName)
  await account.click()
  await expect(popover).toBeInViewport({ ratio: 1 })
  await expect(popover.locator('img')).toHaveJSProperty('naturalWidth', 24)
  await expect(popover).toContainText(profile.email)
  const toggle = popover.getByRole('switch')
  await toggle.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await expect(popover).toHaveCount(0)
  await expect(account).toBeFocused()
  await account.click()
  await popover.getByRole('button', { name: 'Feedback', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Send feedback' })).toBeVisible()
  await page.keyboard.press('Escape')
  await account.click()
  await popover.getByRole('button', { name: 'What’s new', exact: true }).click()
  await expect(page.getByRole('tablist', { name: 'Update slides' })).toBeVisible()
  await page.keyboard.press('Escape')
  await button('Collapse sidebar').click()
  await page.setViewportSize({ width: 760, height: 560 })
  await account.click()
  await expect(popover).toBeInViewport({ ratio: 1 })
  await expect.poll(async () => (await popover.boundingBox())!.x).toBeLessThan(90)
  await page.mouse.click(660, 125)
  await expect(popover).toHaveCount(0)
  profile.photoUrl = 'https://example.invalid/not-allowed'
  profile.displayName = 'Demo ' + 'User'.repeat(20)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(account.locator('img')).toHaveAttribute('src', '/default-avatar.svg')
  await expect(account.locator('img')).toHaveJSProperty('naturalWidth', 96)
  await account.click()
  await expect(popover.locator('img')).toHaveAttribute('src', '/default-avatar.svg')
  await expect(popover.getByText(profile.displayName)).toBeVisible()
  expect(await popover.evaluate(panel => panel.scrollWidth <= panel.clientWidth)).toBe(true)
  await popover.getByRole('button', { name: 'Sign out' }).click()
  await expect(button('Log in')).toBeVisible()
  expect(signedIn).toBe(false)
})

test('Google photo renders in all account views and uses the same default for broken and missing photos', async ({ page }) => {
  const google = 'https://lh3.googleusercontent.com/a/test=s96-c'
  const profile: { provider: string; email: string; photoUrl: string | null } = {
    provider: 'google', email: 'sample@example.invalid', photoUrl: google,
  }
  await page.route('https://lh3.googleusercontent.com/**', route =>
    route.request().url() === google ? route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72"><rect width="72" height="72" fill="orange"/></svg>',
    }) : route.abort())
  await page.exposeFunction('googlePhoto', (cmd: string) => {
    if (cmd === 'auth_restore') return profile
    if (cmd === 'workspace_load') return { meetings: [], preferences: null }
    return null
  })
  await desktop(page, 'googlePhoto')
  const account = page.getByRole('button', { name: profile.email, exact: true })
  const avatar = page.locator('aside img[referrerpolicy="no-referrer"]')
  await expect(avatar).toHaveJSProperty('naturalWidth', 72)
  await account.click()
  const popover = page.getByRole('dialog', { name: 'Sidenote account' })
  await expect(popover.locator('img')).toHaveAttribute('src', google)
  await popover.getByRole('button', { name: 'Account settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Account settings' }).locator('img[referrerpolicy="no-referrer"]')
  await expect(settings).toHaveJSProperty('naturalWidth', 72)
  for (const url of [google + '-broken', null, 'https://avatars.githubusercontent.com/u/0']) {
    profile.photoUrl = url
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(avatar).toHaveAttribute('src', '/default-avatar.svg')
    await expect(settings).toHaveAttribute('src', '/default-avatar.svg')
    await expect(settings).toHaveJSProperty('naturalWidth', 96)
    profile.photoUrl = google
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(avatar).toHaveAttribute('src', google)
    await expect(settings).toHaveJSProperty('naturalWidth', 72)
  }
  await page.getByRole('button', { name: 'Manage keys & models' }).click()
  await expect(page.getByRole('dialog', { name: 'Account settings' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Preferences' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Account' })).toHaveCount(0)
  await expect(page.locator('#models-section')).toBeInViewport()
})

test('restore failure keeps the workspace closed, reconnects, and locks on expiry', async ({ page }) => {
  let loads = 0
  let session = 'offline'
  await page.exposeFunction('mockRestore', (cmd: string) => {
    if (cmd === 'auth_restore') {
      if (session === 'offline') throw Error('synthetic')
      return session === 'active' ? 'demo@example.invalid' : null
    }
    if (cmd === 'workspace_load') {
      loads++
      return { meetings: [], preferences: null }
    }
    return null
  })
  await desktop(page, 'mockRestore')
  const retry = page.getByRole('button', { name: 'Retry connection' })
  await expect(retry).toBeVisible()
  expect(loads).toBe(0)
  session = 'active'
  await retry.click()
  await expect(page.getByRole('button', { name: 'New meeting', exact: true })).toBeVisible()
  session = 'expired'
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New meeting', exact: true })).toHaveCount(0)
  expect(loads).toBe(1)
})

test('non-Windows first launch shows a one-time welcome without Windows setup', async ({ page }) => {
  const unsupported: string[] = []
  await page.exposeFunction('mockWelcome', (cmd: string) => {
    if (cmd === 'auth_restore') return 'demo@example.invalid'
    if (cmd === 'runtime_info') return { platform: 'linux', audioCapture: false }
    if (['system_check', 'setup_models', 'finish_setup', 'workspace_load'].includes(cmd)) unsupported.push(cmd)
    return null
  })
  await desktop(page, 'mockWelcome')
  const open = page.getByRole('button', { name: 'Done', exact: true })
  await expect(page.getByRole('heading', { name: 'Welcome to Sidenote' })).toBeVisible()
  const create = page.getByRole('button', { name: 'New meeting', exact: true })
  await expect(create).toHaveCount(0)
  await open.click()
  await expect(create).toBeVisible()
  await page.reload()
  await expect(create).toBeVisible()
  await expect(open).toHaveCount(0)
  expect(unsupported).toEqual([])
})
