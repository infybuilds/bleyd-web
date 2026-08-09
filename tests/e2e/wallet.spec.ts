import { expect, test, type Page } from '@playwright/test'

import { admin, playerOne } from './support/credentials'
import { loginThroughUi } from './support/login'

async function openWalletPage(page: Page) {
  await page.goto('/wallet')
  await expect(page.getByText(/Minimum top-up is PHP 50\.00\./)).toBeVisible()
}

test.describe('wallet settings sync', () => {
  test.describe.configure({ mode: 'serial' })

  test('player wallet reflects admin minimum top-up changes', async ({ browser }) => {
    const adminContext = await browser.newContext()
    const playerContext = await browser.newContext()
    const adminPage = await adminContext.newPage()
    const playerPage = await playerContext.newPage()

    try {
      await loginThroughUi(adminPage, admin, { landing: 'admin' })
      await loginThroughUi(playerPage, playerOne)

      await openWalletPage(playerPage)

      await adminPage.goto('/admin/wallet')
      await expect(adminPage.getByText('Wallet Operations')).toBeVisible()
      await adminPage.getByRole('button', { name: 'Settings' }).click()

      const minimumTopUpInput = adminPage
        .locator('label', { hasText: 'Minimum top-up PHP' })
        .locator('xpath=following-sibling::input')

      await minimumTopUpInput.fill('75')
      await adminPage.getByRole('button', { name: 'Save Settings' }).click()

      await expect(adminPage.getByText('Wallet settings updated.')).toBeVisible()
      await expect(minimumTopUpInput).toHaveValue('75.00')

      await playerPage.evaluate(() => {
        window.dispatchEvent(new Event('bleyd:wallet-settings-updated'))
      })

      await expect(playerPage.getByText(/Minimum top-up is PHP 75\.00\./)).toBeVisible()

      await minimumTopUpInput.fill('50')
      await adminPage.getByRole('button', { name: 'Save Settings' }).click()

      await expect(adminPage.getByText('Wallet settings updated.')).toBeVisible()
      await expect(minimumTopUpInput).toHaveValue('50.00')

      await playerPage.evaluate(() => {
        window.dispatchEvent(new Event('bleyd:wallet-settings-updated'))
      })

      await expect(playerPage.getByText(/Minimum top-up is PHP 50\.00\./)).toBeVisible()
    } finally {
      await playerContext.close()
      await adminContext.close()
    }
  })
})

test('admin can trace wallet ledger logs by exact day, week, month, and year', async ({ page }) => {
  const ledgerRequestUrls: string[] = []

  await loginThroughUi(page, admin, { landing: 'admin' })
  await page.route('**/api/v1/admin/wallet/transactions**', async (route) => {
    ledgerRequestUrls.push(route.request().url())
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    })
  })

  const expectRequestedRange = async (from: string, to: string) => {
    await expect.poll(() => ledgerRequestUrls.some((requestUrl) => {
      const url = new URL(requestUrl)
      return url.searchParams.get('from') === from && url.searchParams.get('to') === to
    })).toBe(true)
  }

  await page.goto('/admin/wallet')
  await expect(page.getByText('Wallet Operations')).toBeVisible()
  await page.getByRole('button', { name: 'Ledger', exact: true }).click()

  await page.getByLabel('Ledger category').selectOption('tournament_registration')
  await expect.poll(() => ledgerRequestUrls.some((requestUrl) => (
    new URL(requestUrl).searchParams.get('category') === 'tournament_registration'
  ))).toBe(true)

  await page.getByLabel('Ledger period').selectOption('day')
  await page.getByLabel('Ledger date').fill('2025-02-14')
  await expect(page.getByRole('status')).toHaveText('Showing 2025-02-14 – 2025-02-14')
  await expectRequestedRange('2025-02-14', '2025-02-14')

  await page.getByLabel('Ledger period').selectOption('week')
  await page.getByLabel('Ledger week containing date').fill('2025-02-14')
  await expect(page.getByRole('status')).toHaveText('Showing 2025-02-10 – 2025-02-16')
  await expectRequestedRange('2025-02-10', '2025-02-16')

  await page.getByLabel('Ledger period').selectOption('month')
  await page.getByLabel('Ledger month').fill('2024-02')
  await expect(page.getByRole('status')).toHaveText('Showing 2024-02-01 – 2024-02-29')
  await expectRequestedRange('2024-02-01', '2024-02-29')

  await page.getByLabel('Ledger period').selectOption('year')
  await page.getByLabel('Ledger year').fill('2023')
  await expect(page.getByRole('status')).toHaveText('Showing 2023-01-01 – 2023-12-31')
  await expectRequestedRange('2023-01-01', '2023-12-31')
})

test('wallet top-up reuses its idempotency key after an ambiguous server failure', async ({ page }) => {
  const idempotencyKeys: string[] = []

  await page.route('**/wallet/top-ups', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    idempotencyKeys.push(route.request().headers()['idempotency-key'] ?? '')

    if (idempotencyKeys.length === 1) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'PayMongo response was uncertain.' }),
      })
      return
    }

    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          checkout_url: '/wallet',
        },
      }),
    })
  })

  await loginThroughUi(page, playerOne)
  await openWalletPage(page)
  await page.getByPlaceholder('PHP amount').fill('50')

  await page.getByRole('button', { name: 'Top Up via PayMongo' }).click()
  await expect(page.getByText('PayMongo response was uncertain.', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Top Up via PayMongo' }).click()
  await expect.poll(() => idempotencyKeys.length).toBe(2)

  expect(idempotencyKeys[0]).toMatch(/^[0-9a-f-]{36}$/)
  expect(idempotencyKeys[1]).toBe(idempotencyKeys[0])
})
