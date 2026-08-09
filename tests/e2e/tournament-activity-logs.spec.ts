import { expect, test } from '@playwright/test'

test.describe('tournament activity logs', () => {
  test('shows a chronological activity feed and category filters', async ({ page }) => {
    await page.goto('/tournaments/e2e-broken-banner?tab=logs')

    await expect(page.getByRole('button', { name: 'Logs' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('region', { name: 'Tournament activity log' })).toBeVisible()
    await expect(page.getByText('The tournament was created.')).toBeVisible()
    await expect(page.getByText(/by Bleyd system|by .*organizer/i).first()).toBeVisible()

    await page.getByRole('button', { name: 'Organizer' }).click()
    await expect(page.getByRole('button', { name: 'Organizer' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('The tournament was created.')).toBeVisible()
  })
})
