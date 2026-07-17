import { expect, test } from '@playwright/test'

import { organizerOne } from './support/credentials'
import { loginThroughUi } from './support/login'

test('organizer manually assigns a ready bracket match to an empty station', async ({ page }) => {
  await loginThroughUi(page, organizerOne)
  await page.goto('/tournaments/e2e-manual-station?tab=stations')

  await expect(page.getByText('E2E Manual Station Cup').first()).toBeVisible()

  const matchSelect = page.getByRole('combobox', { name: 'Assign match to Manual Station' })
  await expect(matchSelect).toBeVisible()
  await expect(
    matchSelect.getByRole('option', {
      name: 'Round 1 · Match 1 · test_player_01 vs test_player_02',
    }),
  ).toBeAttached()

  await matchSelect.selectOption({
    label: 'Round 1 · Match 1 · test_player_01 vs test_player_02',
  })

  await expect(matchSelect).toHaveCount(0)
  await expect(page.getByText('Round 1', { exact: true })).toBeVisible()
  await expect(page.getByText('test_player_01', { exact: true })).toBeVisible()
  await expect(page.getByText('test_player_02', { exact: true })).toBeVisible()
})
