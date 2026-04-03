import { expect, test, type Page } from '@playwright/test'

import { playerOne, playerTwo } from './support/credentials'
import { loginThroughUi } from './support/login'

async function dismissDuelOutcomeModalIfPresent(page: Page) {
  const duelOutcomeDialog = page.getByRole('dialog', { name: 'Duel Outcome' })

  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!(await duelOutcomeDialog.isVisible().catch(() => false))) {
      await page.waitForTimeout(250)

      if (!(await duelOutcomeDialog.isVisible().catch(() => false))) {
        return
      }
    }

    await duelOutcomeDialog.getByRole('button', { name: 'Close' }).first().click()
    await expect(duelOutcomeDialog).not.toBeVisible()
    await page.waitForTimeout(250)
  }
}

async function submitInviteCode(page: Page, inviteCode: string) {
  const duelChallengeSentMessage = page.getByText(
    'Duel challenge sent. Waiting for opponent response.',
  )
  const emptyInviteCodeWarning = page.getByText(
    'Enter an invite code before sending the challenge.',
  )
  const inviteCodeInput = page.getByTestId('duel-opponent-invite-code')
  const inviteButton = page.getByRole('button', { name: 'Invite' })

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await dismissDuelOutcomeModalIfPresent(page)
    await expect(inviteCodeInput).toBeVisible()
    await inviteCodeInput.fill(inviteCode)
    await dismissDuelOutcomeModalIfPresent(page)
    await inviteButton.click()

    try {
      await expect(duelChallengeSentMessage).toBeVisible({ timeout: 15_000 })
      return
    } catch (error) {
      const shouldRetry = attempt === 0 &&
        (await emptyInviteCodeWarning.isVisible().catch(() => false))

      if (!shouldRetry) {
        throw error
      }
    }
  }
}

test.describe('duel flows', () => {
  test.describe.configure({ mode: 'serial' })

  test('duel history shows seeded battle data', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()

    await loginThroughUi(page, playerOne)
    await dismissDuelOutcomeModalIfPresent(page)
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Duel History' }).click()

    await expect(page).toHaveURL(/\/duel-history$/)
    await expect(page.getByRole('heading', { name: 'Duel History' })).toBeVisible()
    await expect(page.getByRole('row', { name: new RegExp(playerTwo.bladerName, 'i') })).toBeVisible()

    await context.close()
  })

  test('dashboard duel flow works across two seeded users', async ({ browser }) => {
    const playerOneContext = await browser.newContext()
    const playerTwoContext = await browser.newContext()

    const playerOnePage = await playerOneContext.newPage()
    const playerTwoPage = await playerTwoContext.newPage()

    await loginThroughUi(playerOnePage, playerOne)
    await loginThroughUi(playerTwoPage, playerTwo)
    await dismissDuelOutcomeModalIfPresent(playerOnePage)
    await dismissDuelOutcomeModalIfPresent(playerTwoPage)

    await playerOnePage.getByRole('button', { name: 'Start Duel' }).click()
    await dismissDuelOutcomeModalIfPresent(playerOnePage)
    await expect(playerOnePage.getByTestId('duel-invite-code')).not.toHaveText('------')
    const inviteCode = (await playerOnePage.getByTestId('duel-invite-code').textContent())?.trim() ?? ''

    expect(inviteCode).toMatch(/^(?=.*[A-Z0-9])[A-Z0-9-]{6,}$/)

    await playerTwoPage.getByRole('button', { name: 'Start Duel' }).click()
    await expect(playerTwoPage.getByTestId('duel-invite-code')).not.toHaveText('------')
    await dismissDuelOutcomeModalIfPresent(playerTwoPage)
    await submitInviteCode(playerTwoPage, inviteCode)

    await expect(playerOnePage.getByRole('heading', { name: 'Duel Invite' })).toBeVisible({
      timeout: 30_000,
    })

    await playerOnePage.getByRole('button', { name: 'Accept' }).click()

    await expect(playerOnePage.getByRole('heading', { name: 'Duel In Progress' })).toBeVisible({
      timeout: 30_000,
    })

    await expect(playerTwoPage.getByRole('heading', { name: 'Duel In Progress' })).toBeVisible({
      timeout: 30_000,
    })

    await playerOneContext.close()
    await playerTwoContext.close()
  })
})
