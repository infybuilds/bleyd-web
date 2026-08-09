import { expect, test } from '@playwright/test'

const TOURNAMENT_SLUG = 'e2e-broken-banner'
const TOURNAMENT_TITLE = 'E2E Broken Banner Cup'

test.describe('tournament list back navigation', () => {
  test('restores the current list page with both in-app and browser back navigation', async ({ page }) => {
    await page.route('**/api/v1/tournaments**', async (route) => {
      const url = new URL(route.request().url())

      if (url.pathname !== '/api/v1/tournaments') {
        await route.continue()
        return
      }

      const requestedPage = Number(url.searchParams.get('page') ?? 1)

      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          data: requestedPage === 3
            ? [{
                id: 1,
                slug: TOURNAMENT_SLUG,
                title: TOURNAMENT_TITLE,
                status: 'registration_open',
                visibility: 'public',
                starts_at: '2026-12-01T09:00:00+08:00',
                players_count: 0,
                max_players: 16,
              }]
            : [],
          meta: {
            current_page: requestedPage,
            last_page: 3,
            per_page: 10,
            total: 21,
          },
        }),
      })
    })

    await page.goto('/tournaments?page=3')

    await expect(page.getByText('Page 3 of 3')).toBeVisible()
    await expect(page.getByText(TOURNAMENT_TITLE)).toBeVisible()

    await page.getByRole('link', { name: 'Open' }).click()
    await expect(page).toHaveURL(new RegExp(`/tournaments/${TOURNAMENT_SLUG}$`))

    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page).toHaveURL(/\/tournaments\?page=3$/)
    await expect(page.getByText('Page 3 of 3')).toBeVisible()

    await page.getByRole('link', { name: 'Open' }).click()
    await expect(page).toHaveURL(new RegExp(`/tournaments/${TOURNAMENT_SLUG}$`))

    await page.goBack()
    await expect(page).toHaveURL(/\/tournaments\?page=3$/)
    await expect(page.getByText('Page 3 of 3')).toBeVisible()
  })
})
