import { expect, type Page } from '@playwright/test'

type SeededPlayerCredentials = {
  login: string
  password: string
}

type LoginOptions = {
  /**
   * Where the user lands after signing in. Players go to the dashboard;
   * admins are redirected into the admin panel (`/admin/*`).
   */
  landing?: 'dashboard' | 'admin'
}

export async function loginThroughUi(
  page: Page,
  credentials: SeededPlayerCredentials,
  options: LoginOptions = {},
) {
  const { landing = 'dashboard' } = options

  await page.goto('/login')

  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.getByRole('textbox', { name: 'Email or Blader Name' }).fill(credentials.login)
  await page.locator('#login-password').fill(credentials.password)

  await Promise.all([
    page.getByRole('button', { name: 'Login' }).click(),
  ])

  if (landing === 'admin') {
    await expect(page).toHaveURL(/\/admin(\/|$)/, { timeout: 15_000 })
    return
  }

  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Start Duel' })).toBeVisible()
}
