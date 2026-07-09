import { expect, test } from '@playwright/test'

import { playerOne, playerTwo } from './support/credentials'
import { loginThroughUi } from './support/login'

test.describe('rankings (PRD-20)', () => {
  test('seeded board renders players and a total-players figure', async ({ page }) => {
    await loginThroughUi(page, playerOne)

    await page.goto('/rankings')

    // Board is seeded, so it renders rows for real players instead of a "no board" dead end.
    await expect(page.getByText(/\d+ players? on Bleyd/i)).toBeVisible()
    await expect(page.getByText('No duel ranking entries available.')).toHaveCount(0)

    await expect(page.getByText(playerOne.bladerName)).toBeVisible()
    await expect(page.getByText(playerTwo.bladerName)).toBeVisible()
  })
})
