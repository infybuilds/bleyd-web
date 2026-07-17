import { expect, test, type Page } from '@playwright/test'

import { organizerOne, playerOne } from './support/credentials'
import { loginThroughUi } from './support/login'

async function openBladersTab(page: Page, slug: string, title: string) {
  await page.goto(`/tournaments/${slug}`)
  await expect(page.getByText(title).first()).toBeVisible()
  await page.getByRole('button', { name: 'Bladers' }).click()
}

test.describe('tournament guest bladers', () => {
  test('organizer can add and remove a normalized guest from a draft tournament', async ({ page }) => {
    const guestName = 'E2E New Guest'

    await loginThroughUi(page, organizerOne)
    await openBladersTab(page, 'e2e-guest-draft', 'E2E Guest Draft Cup')
    await page.getByRole('button', { name: 'Add guest bladers' }).click()

    const dialog = page.getByRole('dialog', { name: 'Add guest blader' })
    await dialog.getByRole('textbox', { name: 'Blader name' }).fill('  E2E New   Guest  ')
    await dialog.getByRole('button', { name: 'Add guest' }).click()

    await expect(page.getByText(guestName, { exact: true })).toBeVisible()
    await expect(page.getByText('Guest', { exact: true })).toBeVisible()
    await expect(page.getByText('Guest blader added', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: `Remove guest ${guestName}` }).click()
    const removeDialog = page.getByRole('dialog', { name: 'Remove guest blader' })
    await expect(removeDialog).toContainText('no Bleyd account or wallet transaction')
    await removeDialog.getByRole('button', { name: 'Remove guest' }).click()

    await expect(page.getByText(guestName, { exact: true })).toHaveCount(0)
    await expect(page.getByText('Guest blader removed', { exact: true })).toBeVisible()
  })

  test('duplicate guest names are rejected and the modal stays open', async ({ page }) => {
    await loginThroughUi(page, organizerOne)
    await openBladersTab(page, 'e2e-guest-duplicate', 'E2E Guest Duplicate Cup')
    await page.getByRole('button', { name: 'Add guest bladers' }).click()

    const dialog = page.getByRole('dialog', { name: 'Add guest blader' })
    await dialog.getByRole('textbox', { name: 'Blader name' }).fill('  EXISTING   walk-IN ')
    await dialog.getByRole('button', { name: 'Add guest' }).click()

    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('That blader name is already used in this tournament.')).toBeVisible()
    await expect(page.getByText('Existing Walk-in', { exact: true })).toHaveCount(1)
  })

  test('a guest consumes capacity and disables further guest additions', async ({ page }) => {
    await loginThroughUi(page, organizerOne)
    await openBladersTab(page, 'e2e-guest-full', 'E2E Full Guest Cup')

    await expect(page.getByText('Capacity Guest', { exact: true })).toBeVisible()
    await expect(page.getByText('Guest', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tournament full (1/1)' })).toBeDisabled()
  })

  test('a non-owner can see the tournament but cannot manage guest bladers', async ({ page }) => {
    await loginThroughUi(page, playerOne)
    await openBladersTab(page, 'e2e-guest-duplicate', 'E2E Guest Duplicate Cup')

    await expect(page.getByText('Existing Walk-in', { exact: true })).toBeVisible()
    await expect(page.getByText('Guest', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add guest bladers' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Remove guest Existing Walk-in' })).toHaveCount(0)
  })

  test('completed tournaments retain guest identity and historical results without removal controls', async ({ page }) => {
    await loginThroughUi(page, organizerOne)
    await openBladersTab(page, 'e2e-guest-completed', 'E2E Completed Guest Cup')

    await expect(page.getByText('Completed Guest', { exact: true })).toBeVisible()
    await expect(page.getByText('Guest', { exact: true })).toBeVisible()
    await expect(page.getByText('2-1-0', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Add guest bladers' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Remove guest Completed Guest' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Remove test_player_01' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Refund test_player_01' })).toHaveCount(0)
  })

  test('completed paid tournaments do not allow the player to back out', async ({ page }) => {
    await loginThroughUi(page, playerOne)
    await page.goto('/tournaments/e2e-guest-completed')

    await expect(page.getByText('E2E Completed Guest Cup').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Request Withdrawal' })).toHaveCount(0)
  })
})
