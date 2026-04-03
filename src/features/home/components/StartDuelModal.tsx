import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { cn } from '../../../utils/cn'
import type { DuelResource } from '../services/homepageService'

type StartDuelModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  isInviteLoading: boolean
  inviteCode: string | null
  inviteQrDataUrl: string | null
  inviteErrorMessage: string | null
  opponentInviteCode: string
  onOpponentInviteCodeChange: (value: string) => void
  onSubmitInviteCode: () => void
  isSubmittingInviteCode: boolean
  submitMessage: string | null
  submitMessageTone: 'accent' | 'warning' | 'muted'
  isProgressMode: boolean
  duelElapsedSeconds?: number
  duel: DuelResource | null
  currentDuelSeat: 'challenged' | 'challenger' | 'unknown'
  progressPrimaryLabel: string
  progressPrimaryDisabled: boolean
  onProgressPrimaryAction: () => void
  isProgressCloseConfirmationRequired: boolean
  progressCloseWarningMessage: string
  isConfirmingProgressClose: boolean
  onConfirmProgressClose: () => Promise<boolean>
}

export function StartDuelModal({
  open,
  onOpenChange,
  isInviteLoading,
  inviteCode,
  inviteQrDataUrl,
  inviteErrorMessage,
  opponentInviteCode,
  onOpponentInviteCodeChange,
  onSubmitInviteCode,
  isSubmittingInviteCode,
  submitMessage,
  submitMessageTone,
  isProgressMode,
  duelElapsedSeconds = 0,
  duel,
  currentDuelSeat,
  progressPrimaryLabel,
  progressPrimaryDisabled,
  onProgressPrimaryAction,
  isProgressCloseConfirmationRequired,
  progressCloseWarningMessage,
  isConfirmingProgressClose,
  onConfirmProgressClose,
}: StartDuelModalProps) {
  const hasInviteData = Boolean(inviteCode) || Boolean(inviteQrDataUrl)
  const [isProgressCloseWarningOpen, setIsProgressCloseWarningOpen] = useState(false)

  const leftPlayerName = duel?.challenger?.blader_name ?? 'Player 1'
  const rightPlayerName = duel?.user?.blader_name ?? 'Player 2'

  useEffect(() => {
    if (!open) {
      setIsProgressCloseWarningOpen(false)
    }
  }, [open])

  function requestClose() {
    if (!isProgressMode) {
      onOpenChange(false)
      return
    }

    if (isConfirmingProgressClose) {
      return
    }

    if (isProgressCloseConfirmationRequired) {
      setIsProgressCloseWarningOpen(true)
      return
    }

    onOpenChange(false)
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      requestClose()
      return
    }

    onOpenChange(nextOpen)
  }

  async function handleConfirmClose() {
    const closed = await onConfirmProgressClose()
    if (closed) {
      setIsProgressCloseWarningOpen(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby="start-duel-description"
        onPointerDownOutside={(event) => {
          if (!isProgressMode) {
            return
          }

          if (isConfirmingProgressClose) {
            event.preventDefault()
            return
          }

          if (isProgressCloseConfirmationRequired) {
            event.preventDefault()
            setIsProgressCloseWarningOpen(true)
          }
        }}
        onEscapeKeyDown={(event) => {
          if (!isProgressMode) {
            return
          }

          if (isConfirmingProgressClose) {
            event.preventDefault()
            return
          }

          if (isProgressCloseConfirmationRequired) {
            event.preventDefault()
            setIsProgressCloseWarningOpen(true)
          }
        }}
        className="overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,820px)]"
      >
        <DialogTitle className="sr-only">Start a Duel</DialogTitle>
        <DialogDescription id="start-duel-description" className="sr-only">
          Generate and share your invite QR code, or manage duel progress once accepted.
        </DialogDescription>

        <div className="relative">
          <button
            type="button"
            onClick={requestClose}
            disabled={isConfirmingProgressClose}
            className="absolute right-4 top-4 inline-flex size-10 items-center justify-center rounded-full border border-bleyd-accent/60 bg-black/50 text-bleyd-accent transition hover:bg-bleyd-accent/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
            aria-label="Close Start Duel modal"
          >
            <X className="size-5" aria-hidden="true" />
          </button>

          <div className="border-b border-bleyd-accent/25 px-6 pb-4 pt-7 sm:px-8 sm:pt-8">
            <h2 className="text-center font-display text-3xl font-semibold uppercase tracking-[0.07em] text-white sm:text-4xl">
              {isProgressMode ? 'Duel In Progress' : 'Start a Duel'}
            </h2>
          </div>

          {isProgressMode ? (
            <div className="px-6 py-8 sm:px-8 sm:py-10">
              {isProgressCloseWarningOpen ? (
                <div className="mx-auto max-w-[560px] border border-bleyd-accent/55 bg-black/30 px-6 py-8 text-center">
                  <p className="text-sm font-semibold uppercase tracking-[0.08em] text-red-500">
                    Warning:
                  </p>
                  <p className="mt-2 text-sm text-red-400">
                    {progressCloseWarningMessage}
                  </p>

                  <div className="mt-8 flex items-center justify-center gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleConfirmClose()}
                      disabled={isConfirmingProgressClose}
                      className="h-9 rounded-[2px] border-red-500/80 px-6 text-[11px] uppercase tracking-[0.16em] text-red-400 hover:bg-red-500/15"
                    >
                      {isConfirmingProgressClose ? 'Closing...' : 'Close'}
                    </Button>
                    <Button
                      type="button"
                      variant="muted"
                      onClick={() => setIsProgressCloseWarningOpen(false)}
                      disabled={isConfirmingProgressClose}
                      className="h-9 rounded-[2px] px-6 text-[11px] uppercase tracking-[0.16em]"
                    >
                      Go Back
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-6">
                    <p
                      className={cn(
                        'text-right font-display text-3xl font-semibold uppercase tracking-[0.04em] text-white/86 sm:text-4xl',
                        currentDuelSeat === 'challenger' && 'text-bleyd-accent',
                      )}
                    >
                      {leftPlayerName}
                    </p>
                    <p className="font-display text-4xl font-semibold uppercase tracking-[0.04em] text-white sm:text-5xl">
                      VS
                    </p>
                    <p
                      className={cn(
                        'text-left font-display text-3xl font-semibold uppercase tracking-[0.04em] text-white/86 sm:text-4xl',
                        currentDuelSeat === 'challenged' && 'text-bleyd-accent',
                      )}
                    >
                      {rightPlayerName}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-col items-center gap-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Elapsed
                    </p>
                    <p className="font-display text-4xl font-semibold tracking-[0.08em] text-bleyd-accent tabular-nums">
                      {String(Math.floor(duelElapsedSeconds / 60)).padStart(2, '0')}:{String(duelElapsedSeconds % 60).padStart(2, '0')}
                    </p>
                  </div>

                  <div className="mt-6 flex justify-center">
                    <Button
                      onClick={onProgressPrimaryAction}
                      disabled={progressPrimaryDisabled}
                      className={cn(
                        'h-13 min-w-[220px] rounded-[3px] border text-2xl font-semibold uppercase tracking-[0.06em] shadow-none sm:min-w-[260px]',
                        progressPrimaryDisabled &&
                          'cursor-not-allowed border-bleyd-accent/45 bg-transparent text-white/88',
                      )}
                    >
                      {progressPrimaryLabel}
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid gap-4 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] sm:px-8 sm:py-7">
              <section className="space-y-3 text-center">
                {isInviteLoading ? (
                  <div className="mx-auto flex h-[198px] w-[198px] items-center justify-center rounded-sm border border-bleyd-accent/35 bg-black/50 text-xs uppercase tracking-[0.12em] text-white/60">
                    Generating...
                  </div>
                ) : hasInviteData ? (
                  <div className="mx-auto h-[198px] w-[198px] rounded-sm border border-bleyd-accent/35 bg-white p-2">
                    {inviteQrDataUrl ? (
                      <img
                        src={inviteQrDataUrl}
                        alt="Duel invite QR code"
                        width={182}
                        height={182}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-center text-xs uppercase tracking-[0.12em] text-black/70">
                        QR unavailable
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mx-auto flex h-[198px] w-[198px] items-center justify-center rounded-sm border border-amber-400/35 bg-amber-400/8 text-xs uppercase tracking-[0.12em] text-amber-200">
                    Invite unavailable
                  </div>
                )}

                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/82">
                    Invite Code
                  </p>
                  <p
                    data-testid="duel-invite-code"
                    className="mt-1 font-display text-3xl font-semibold tracking-[0.12em] text-bleyd-accent"
                  >
                    {isInviteLoading ? '------' : (inviteCode ?? '------')}
                  </p>
                </div>
              </section>

              <div className="hidden bg-bleyd-accent/45 sm:block" />

              <section className="flex flex-col justify-center gap-4">
                <p className="text-center text-[12px] font-semibold uppercase tracking-[0.14em] text-white/88">
                  Enter Invite Code
                </p>
                <Input
                  data-testid="duel-opponent-invite-code"
                  value={opponentInviteCode}
                  onChange={(event) => onOpponentInviteCodeChange(event.target.value)}
                  placeholder="e.g. 1H1-4NW"
                  maxLength={7}
                  autoCapitalize="characters"
                  className="h-11 rounded-none border-bleyd-accent/45 bg-white/95 text-center text-[20px] font-semibold tracking-[0.12em] text-black uppercase placeholder:text-black/40 focus-visible:ring-bleyd-accent/50"
                />
                <div className="flex justify-center">
                  <Button
                    size="sm"
                    onClick={onSubmitInviteCode}
                    disabled={isSubmittingInviteCode || isInviteLoading}
                    className="h-8 rounded-sm px-4 text-[10px] uppercase tracking-[0.14em]"
                  >
                    {isSubmittingInviteCode ? 'Inviting...' : 'Invite'}
                  </Button>
                </div>
              </section>
            </div>
          )}

          {(inviteErrorMessage || submitMessage) && !isProgressMode && (
            <div className="border-t border-bleyd-accent/22 px-6 py-3 sm:px-8">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={inviteErrorMessage ? 'warning' : submitMessageTone}>
                  {inviteErrorMessage ? 'Notice' : 'Duel'}
                </Badge>
                <p
                  className={cn(
                    'text-xs',
                    inviteErrorMessage ? 'text-amber-200' : 'text-white/82',
                  )}
                >
                  {inviteErrorMessage ?? submitMessage}
                </p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
