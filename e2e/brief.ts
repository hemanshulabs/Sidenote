import { expect, type Page } from '@playwright/test'

export async function importResume(page: Page, text: string) {
  await page.getByLabel('Import resume').setInputFiles({
    name: 'example.txt', mimeType: 'text/plain', buffer: Buffer.from(text),
  })
  await expect(page.getByRole('button', { name: 'Remove resume' })).toBeEnabled()
}

export async function openPreferences(page: Page) {
  await page.getByRole('complementary').getByRole('button', { name: 'Settings', exact: true }).click()
  const preferences = page.getByRole('tab', { name: 'Preferences' })
  await preferences.click()
  await expect(preferences).toHaveAttribute('aria-selected', 'true')
}
