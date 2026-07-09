import { expect, test } from '@playwright/test'

import { admin, organizerOne, playerOne } from './support/credentials'
import { loginThroughUi } from './support/login'

test.describe('admin user directory (PRD-19)', () => {
  test('lists all users with a total and supports search', async ({ page }) => {
    await loginThroughUi(page, admin, { landing: 'admin' })

    await page.goto('/admin/players')

    // Directory renders regardless of ranking scores, with a total-players figure.
    await expect(page.getByText('User Directory')).toBeVisible()
    await expect(page.getByText(/\d+ total/)).toBeVisible()

    const directorySearch = page.getByRole('searchbox', {
      name: /Search users by blader name, email, or id/i,
    })
    await expect(directorySearch).toBeVisible()

    // All seeded users are present, including the organizer (no ranking score).
    await expect(page.getByText(playerOne.bladerName).first()).toBeVisible()
    await expect(page.getByText(organizerOne.bladerName).first()).toBeVisible()

    // Search narrows the directory.
    await directorySearch.fill('organizer')
    await expect(page.getByText('1 total')).toBeVisible()
  })
})
