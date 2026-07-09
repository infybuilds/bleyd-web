import { expect, test, type Page } from '@playwright/test'

const BROKEN_BANNER_TITLE = 'E2E Broken Banner Cup'

/** Number of <img> elements that finished loading but have no pixels (the browser broken-image icon). */
async function brokenImageCount(page: Page) {
  return page.evaluate(() =>
    Array.from(document.images).filter((img) => img.complete && img.naturalWidth === 0).length,
  )
}

test.describe('tournament banner fallback (PRD-08)', () => {
  test('broken banner URL shows placeholder, never a broken-image icon', async ({ page }) => {
    await page.goto('/tournaments')

    const brokenCard = page.getByText(BROKEN_BANNER_TITLE)
    await expect(brokenCard).toBeVisible()

    // List thumbnail falls back to the "No Banner" placeholder instead of a broken icon.
    await expect(page.getByText('No Banner').first()).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(await brokenImageCount(page)).toBe(0)

    // Detail resolves the banner via the same path and falls back gracefully too.
    await page.getByRole('link', { name: 'Open' }).first().click()
    await expect(page).toHaveURL(/\/tournaments\/[^/]+$/)
    await expect(page.getByText(BROKEN_BANNER_TITLE).first()).toBeVisible()

    await page.waitForLoadState('networkidle')
    // The failed banner <img> is swapped for the gradient placeholder, so no banner image remains.
    await expect(page.locator('img[alt$="banner"]')).toHaveCount(0)
    expect(await brokenImageCount(page)).toBe(0)
  })
})
