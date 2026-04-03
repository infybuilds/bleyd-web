import { expect, test } from '@playwright/test'

test('public home and login route are reachable', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /manage your next tournament/i })).toBeVisible()
  await page.getByRole('link', { name: 'Login' }).first().click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible()
})
