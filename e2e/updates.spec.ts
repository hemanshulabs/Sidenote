import { test, expect } from '@playwright/test'

test('automatic check, deliberate installation, recovery and Groq setup link', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    localStorage.setItem('sidenote.whatsNewSeen', '0.5.1')
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } }, transformCallback: () => 1,
        invoke: async (cmd: string, args: { version?: string }) => {
          if (cmd === 'auth_restore') return 'demo@example.invalid'
          if (cmd === 'workspace_load') return { meetings: [], preferences: null }
          if (cmd === 'runtime_info') return { platform: 'windows', version: '0.6.0', audioCapture: false }
          if (cmd === 'open_release') document.documentElement.dataset.release = args.version
          if (cmd === 'check_update') return { published: '2026-12-28T12:00:00Z', available: true, latest: '0.6.1', configured: true }
          if (cmd === 'install_update') {
            document.documentElement.dataset.install = args.version
            throw Error('synthetic')
          }
          if (cmd === 'open_sponsor') document.documentElement.dataset.sponsor = 'opened'
          if (cmd === 'open_groq_keys') document.documentElement.dataset.groq = 'opened'
          if (cmd === 'groq_slots') return []
          return null
        },
      },
    })
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByText('What’s new in v0.6.0', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in with Google or GitHub' })).toBeVisible()
  await page.getByRole('tab', { name: 'Slide 2 of 4: Guided first launch' }).click()
  await expect(page.getByText(/Existing workspaces skip setup/)).toBeVisible()
  await page.getByRole('tab', { name: 'Slide 3 of 4: Your account in the sidebar' }).click()
  await expect(page.getByText(/sign out on all devices/i)).toBeVisible()
  await page.getByRole('tab', { name: 'Slide 4 of 4: Smoother workspace controls' }).click()
  await expect(page.getByRole('heading', { name: 'Smoother workspace controls' })).toBeVisible()
  await page.getByRole('button', { name: 'Get started' }).click()
  expect(await page.evaluate(() => localStorage.getItem('sidenote.whatsNewSeen'))).toBe('0.6.0')
  await expect(button('Update to v0.6.1')).toBeVisible()
  await button('Notifications').click()
  await expect(page.getByText('Sidenote v0.6.1')).toBeVisible()
  await expect(page.locator('time')).toHaveAttribute('datetime', '2026-12-28T12:00:00Z')
  await button('Release notes').click()
  await expect(page.locator('html')).toHaveAttribute('data-release', '0.6.1')
  await button('Review update').click()
  await expect(page.getByText(/Windows.*v0.6.0/)).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-install')
  await button('Update and restart').click()
  await expect(page.locator('html')).toHaveAttribute('data-install', '0.6.1')
  await expect(page.getByText(/Update failed/)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Sponsor' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-sponsor', 'opened')
  await button('Settings').click()
  await expect(page.getByRole('tab', { name: 'Preferences' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Account' })).toHaveCount(0)
  await expect(page.getByRole('tablist', { name: 'Settings sections' }).getByRole('tab')).toHaveCount(2)
  await page.getByRole('tab', { name: 'Shortcuts' }).click()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Preferences' })).toBeFocused()
  const link = page.getByRole('link', { name: /Create a Groq API key/ })
  await expect(link).toHaveAttribute('href', 'https://console.groq.com/keys')
  await expect(link.getByText('https://console.groq.com/keys', { exact: true })).toBeVisible()
  await expect(link).not.toContainText('&nearr;')
  await link.click()
  await expect(page.locator('html')).toHaveAttribute('data-groq', 'opened')
})
