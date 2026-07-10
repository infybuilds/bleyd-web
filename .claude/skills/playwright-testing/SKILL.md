---
name: playwright-testing
description: "Use this skill for Playwright end-to-end testing in the Bleyd web app. Trigger whenever an E2E spec under tests/e2e/ is being written, edited, fixed, or run — including fixing specs that broke after a UI change, adding assertions, adding page-object/support helpers, and choosing role-based selectors. Always activate when the user mentions E2E tests, tests/e2e, Playwright, browser testing, or asks how to test a user flow end-to-end. Covers: test()/expect() syntax, role-based locators (getByRole/getByLabel), login/support helpers, webServer setup, running the narrowest spec, and the project's npm test scripts. Do not use for unit-level or component logic — this app's automated tests are Playwright E2E only."
metadata:
  author: bleyd
---

# Playwright E2E Testing (Bleyd Web)

End-to-end tests live in `tests/e2e/` and run against a real dev server + a prepared API. Follow the existing specs' shape.

## Layout

- Specs: `tests/e2e/*.spec.ts` (e.g. `public.spec.ts`, `duel.spec.ts`, `wallet.spec.ts`).
- Shared helpers: `tests/e2e/support/` — reusable flows like `login.ts` and fixtures like `credentials.ts`.
- Config: `playwright.config.ts` at the project root.

## Running Tests

Prefer the **narrowest relevant spec** over the full suite for a focused change.

```bash
# Full suite (prepares API automatically, then runs Playwright)
npm run test:e2e

# One spec / one test — pass Playwright args after the script
npm run test:e2e -- tests/e2e/public.spec.ts
npm run test:e2e -- -g "public home and login route"

# Headed / UI modes for debugging
npm run test:e2e:headed
npm run test:e2e:ui
```

- First-time setup needs browser binaries: `npm run test:e2e:install-browser` (installs Chromium into `.playwright-browsers`).
- API prep is handled by `npm run test:e2e:prepare-api` (invoked automatically by the `test:e2e*` scripts). Use these scripts rather than inventing ad-hoc setup.
- `playwright.config.ts` starts two `webServer`s (the E2E API via `scripts/start_api_e2e_server.sh`, and the Vite dev server on `127.0.0.1:5173`) and reuses running servers locally.

## Writing Specs

Use role-based, user-facing locators — they match how the existing specs are written and stay resilient to markup changes.

```ts
import { expect, test } from '@playwright/test'

test('public home and login route are reachable', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /manage your next tournament/i })).toBeVisible()
  await page.getByRole('link', { name: 'Login' }).first().click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: /sign in/i })).toBeVisible()
})
```

Guidelines:

- Prefer `getByRole`, `getByLabel`, and accessible-name regexes (`/sign in/i`) over brittle CSS selectors. Reach for `locator('#id')` only when there is no good accessible handle (as `login.ts` does for `#login-password`).
- Use web-first assertions (`await expect(locator).toBeVisible()`, `toHaveURL(...)`) so Playwright auto-waits. Avoid manual sleeps.
- `baseURL` is configured, so navigate with relative paths (`page.goto('/login')`).

## Support Helpers

Extract reusable flows into `tests/e2e/support/` instead of duplicating them across specs. Example — the login flow:

```ts
import { loginThroughUi } from './support/login'
import { seededPlayer } from './support/credentials'

test('authenticated flow', async ({ page }) => {
  await loginThroughUi(page, seededPlayer)
  // ...continue as a logged-in user
})
```

- Keep credentials/fixtures in `support/` (e.g. `credentials.ts`), not inline in specs.
- When a helper asserts a post-condition (login lands on `/dashboard` and shows "Start Duel"), keep those assertions in the helper so every caller inherits the guarantee.

## Notes

- Tests run serially (`fullyParallel: false`); don't assume isolation via parallel workers.
- Traces, screenshots, and video are retained on failure — check `test-results/` and the HTML report when a spec fails.
- Do NOT delete existing specs without approval.
