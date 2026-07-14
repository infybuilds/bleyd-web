import { useState } from 'react'

import { BleydzAmount } from '../../../components/branding/BleydzCoin'
import { Card, CardContent } from '../../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import { TournamentRegistrationDialog } from './TournamentRegistrationDialog'

type TournamentViewerAccessCardProps = {
  show: boolean
  viewerAccessMessage: string | null
  showAdminCannotRegisterNote: boolean
  requiresPayment: boolean
  feeAmountBz: number | string | null
  canSelfCheckIn: boolean
  canSelfCheckInNow: boolean
  hasCheckInWindowOpened: boolean
  checkInOpensAtLabel: string | null
  isTournamentStarted: boolean
  isCheckingInTournament: boolean
  onSelfCheckInTournament: () => void
  canRegisterToTournament: boolean
  isRegisteringTournament: boolean
  registerErrorMessage: string | null
  onRegisterTournament: () => Promise<boolean>
  canWithdrawFromTournament: boolean
  isWithdrawing: boolean
  onWithdrawTournament: () => Promise<boolean>
  withdrawalStatus: string
  onCancelWithdrawalRequest: () => Promise<boolean | void>
  canAcceptInvite: boolean
  isAcceptingInvite: boolean
  onAcceptInvite: () => Promise<boolean>
  onDeclineInvite: () => Promise<boolean>
}

export function TournamentViewerAccessCard({
  show,
  viewerAccessMessage,
  showAdminCannotRegisterNote,
  requiresPayment,
  feeAmountBz,
  canSelfCheckIn,
  canSelfCheckInNow,
  hasCheckInWindowOpened,
  checkInOpensAtLabel,
  isTournamentStarted,
  isCheckingInTournament,
  onSelfCheckInTournament,
  canRegisterToTournament,
  isRegisteringTournament,
  registerErrorMessage,
  onRegisterTournament,
  canWithdrawFromTournament,
  isWithdrawing,
  onWithdrawTournament,
  withdrawalStatus,
  onCancelWithdrawalRequest,
  canAcceptInvite,
  isAcceptingInvite,
  onAcceptInvite,
  onDeclineInvite,
}: TournamentViewerAccessCardProps) {
  const [isRegistrationDialogOpen, setIsRegistrationDialogOpen] = useState(false)
  // PRD-28: confirm before requesting withdrawal.
  const [isWithdrawConfirmOpen, setIsWithdrawConfirmOpen] = useState(false)
  const parsedFeeAmount = Number(feeAmountBz ?? 0)
  const feeLabel = Number.isFinite(parsedFeeAmount) && parsedFeeAmount > 0
    ? parsedFeeAmount.toFixed(2)
    : null

  if (!show) {
    return null
  }

  return (
    <Card className="border-white/10 bg-black/30">
      <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {viewerAccessMessage ? (
            <p className="text-sm text-white/75">{viewerAccessMessage}</p>
          ) : (
            <p className="text-sm text-white/75">
              Tournament details are available in read-only mode.
            </p>
          )}
          {showAdminCannotRegisterNote ? (
            <p className="text-[11px] uppercase tracking-[0.1em] text-white/35">Admins cannot register</p>
          ) : null}
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          {canSelfCheckIn ? (
            <button
              type="button"
              onClick={onSelfCheckInTournament}
              disabled={isCheckingInTournament || !canSelfCheckInNow}
              className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isCheckingInTournament
                ? 'Checking in…'
                : !hasCheckInWindowOpened && checkInOpensAtLabel
                  ? `Opens @ ${checkInOpensAtLabel}`
                  : isTournamentStarted
                    ? 'Check-in closed'
                    : 'Check in'}
            </button>
          ) : null}
          {canRegisterToTournament ? (
            <button
              type="button"
              onClick={() => {
                if (requiresPayment) {
                  setIsRegistrationDialogOpen(true)
                  return
                }

                void onRegisterTournament()
              }}
              disabled={isRegisteringTournament}
              className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isRegisteringTournament
                ? 'Registering…'
                : requiresPayment
                  ? feeLabel
                    ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span>Register &amp; Pay</span>
                        <BleydzAmount
                          value={feeLabel}
                          className="text-xs"
                          valueClassName="leading-none"
                          iconClassName="size-3.5"
                          suffixClassName="tracking-[0.14em]"
                        />
                      </span>
                    )
                    : 'Register & Pay'
                  : 'Register'}
            </button>
          ) : null}
          {canWithdrawFromTournament ? (
            <button
              type="button"
              onClick={() => setIsWithdrawConfirmOpen(true)}
              disabled={isWithdrawing}
              className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-[#f2b36f]/45 bg-[#f2b36f]/10 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2b36f]/60 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isWithdrawing ? 'Requesting…' : 'Request Withdrawal'}
            </button>
          ) : null}
          {withdrawalStatus === 'requested' ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f2b36f]">
                Withdrawal requested — awaiting organizer approval
              </p>
              <button
                type="button"
                onClick={() => {
                  void onCancelWithdrawalRequest()
                }}
                disabled={isWithdrawing}
                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-white/15 bg-white/5 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isWithdrawing ? 'Cancelling…' : 'Cancel request'}
              </button>
            </div>
          ) : null}
          <Dialog open={isWithdrawConfirmOpen} onOpenChange={setIsWithdrawConfirmOpen}>
            <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Request withdrawal?</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-white/70">
                Are you sure you are requesting to withdraw from this tournament? The organizer must
                approve your request; if you paid, your fee is refunded on approval.
              </p>
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setIsWithdrawConfirmOpen(false)}
                  className="h-9 rounded-sm border border-white/12 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isWithdrawing}
                  onClick={() => {
                    void onWithdrawTournament().then((ok) => {
                      if (ok) setIsWithdrawConfirmOpen(false)
                    })
                  }}
                  className="h-9 rounded-sm border border-[#f2b36f]/60 bg-[#f2b36f]/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black disabled:cursor-wait disabled:opacity-60"
                >
                  {isWithdrawing ? 'Requesting…' : 'Confirm'}
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {canAcceptInvite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void onAcceptInvite()
                }}
                disabled={isAcceptingInvite}
                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isAcceptingInvite ? 'Accepting…' : feeLabel
                  ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span>Accept &amp; Pay</span>
                      <BleydzAmount value={feeLabel} className="text-xs" valueClassName="leading-none" iconClassName="size-3.5" suffixClassName="tracking-[0.14em]" />
                    </span>
                  )
                  : 'Accept & Pay'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void onDeclineInvite()
                }}
                disabled={isAcceptingInvite}
                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-[#f2b36f]/45 bg-[#f2b36f]/10 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                Decline
              </button>
            </>
          ) : null}
        </div>
      </CardContent>

      <TournamentRegistrationDialog
        open={isRegistrationDialogOpen}
        onOpenChange={setIsRegistrationDialogOpen}
        requiresPayment={requiresPayment}
        feeAmountBz={feeAmountBz}
        isRegistering={isRegisteringTournament}
        errorMessage={registerErrorMessage}
        onSubmit={onRegisterTournament}
      />
    </Card>
  )
}
