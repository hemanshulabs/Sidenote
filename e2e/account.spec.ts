import { expect, test } from '@playwright/test'

test('desktop cancels, connects, restores, and signs out using IPC only', async ({ page }) => {
  let cancel: (() => void) | undefined
  let first = true
  let connected = false
  await page.exposeFunction('mockAccount', async (command: string, args?: { all: boolean }) => {
    if (command === 'workspace_load') return { meetings: [], preferences: null }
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
  await page.addInitScript(() => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: () => 1,
        invoke: Reflect.get(window, 'mockAccount'),
      },
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    })
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/')
  await button('Log in').click()
  await button('Cancel login').click()
  await button('Log in').click()
  await expect(button('demo@example.invalid')).toBeVisible()
  await page.reload()
  await button('demo@example.invalid').click()
  await button('Sign out on all devices').click()
  await expect(button('Log in')).toBeVisible()
  expect(connected).toBe(false)
})
