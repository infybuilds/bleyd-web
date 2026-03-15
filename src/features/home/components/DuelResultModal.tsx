import { useEffect, useState } from 'react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../utils/cn'

type DuelResultModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmitResult: (result: 'win' | 'loss') => void
  isSubmitting: boolean
  isActionDisabled: boolean
  onReport: () => void
  isReporting: boolean
  isCloseConfirmationRequired: boolean
  isCloseConfirmLoading: boolean
  onConfirmClose: () => Promise<boolean>
  message: string | null
  messageTone: 'accent' | 'warning' | 'muted'
}

export function DuelResultModal({
  open,
  onOpenChange,
  onSubmitResult,
  isSubmitting,
  isActionDisabled,
  onReport,
  isReporting,
  isCloseConfirmationRequired,
  isCloseConfirmLoading,
  onConfirmClose,
  message,
  messageTone,
}: DuelResultModalProps) {
  const [isCloseWarningOpen, setIsCloseWarningOpen] = useState(false)

  useEffect(() => {
    if (!open) {
      setIsCloseWarningOpen(false)
    }
  }, [open])

  function requestClose() {
    if (isCloseConfirmLoading) {
      return
    }

    if (isCloseConfirmationRequired) {
      setIsCloseWarningOpen(true)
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
    const closed = await onConfirmClose()
    if (closed) {
      setIsCloseWarningOpen(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby="duel-result-description"
        onPointerDownOutside={(event) => {
          if (isCloseConfirmLoading) {
            event.preventDefault()
            return
          }

          if (!isCloseConfirmationRequired) {
            return
          }

          event.preventDefault()
          setIsCloseWarningOpen(true)
        }}
        onEscapeKeyDown={(event) => {
          if (isCloseConfirmLoading) {
            event.preventDefault()
            return
          }

          if (!isCloseConfirmationRequired) {
            return
          }

          event.preventDefault()
          setIsCloseWarningOpen(true)
        }}
        className="overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,740px)]"
      >
        <button
          type="button"
          onClick={requestClose}
          disabled={isCloseConfirmLoading}
          className="absolute right-4 top-4 text-lg text-white/75 transition hover:text-white disabled:opacity-40"
          aria-label="Close duel result modal"
        >
          ×
        </button>
        <DialogTitle className="sr-only">Battle Results</DialogTitle>
        <DialogDescription id="duel-result-description" className="sr-only">
          Submit your duel result and wait for your opponent confirmation.
        </DialogDescription>
        {isCloseWarningOpen ? (
          <div className="px-8 pb-8 pt-12 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.08em] text-red-500">
              Warning:
            </p>
            <p className="mt-2 text-sm text-red-400">
              If you close this duel, your duel will be voided.
            </p>

            <div className="mt-8 flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleConfirmClose()}
                disabled={isCloseConfirmLoading}
                className="h-9 rounded-[2px] border-red-500/80 px-6 text-[11px] uppercase tracking-[0.16em] text-red-400 hover:bg-red-500/15"
              >
                {isCloseConfirmLoading ? 'Closing...' : 'Close'}
              </Button>
              <Button
                type="button"
                variant="muted"
                onClick={() => setIsCloseWarningOpen(false)}
                disabled={isCloseConfirmLoading}
                className="h-9 rounded-[2px] px-6 text-[11px] uppercase tracking-[0.16em]"
              >
                Go Back
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="border-b border-bleyd-accent/25 px-6 pb-3 pt-8 text-center sm:px-8">
              <p className="font-display text-4xl font-semibold uppercase tracking-[0.06em] text-white">
                Battle Results
              </p>
              <p className="mt-4 text-[28px] font-semibold uppercase tracking-[0.1em] text-white/86">Did you</p>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-6 px-6 py-8 sm:px-10">
              <Button
                type="button"
                onClick={() => onSubmitResult('win')}
                disabled={isActionDisabled || isReporting}
                className="h-24 rounded-[2px] border border-bleyd-accent/70 bg-transparent text-4xl font-semibold uppercase tracking-[0.06em] text-bleyd-accent hover:bg-bleyd-accent/12 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? '...' : 'Win'}
              </Button>

              <p className="text-2xl text-white/80">or</p>

              <Button
                type="button"
                onClick={() => onSubmitResult('loss')}
                disabled={isActionDisabled || isReporting}
                className="h-24 rounded-[2px] border border-bleyd-accent/70 bg-transparent text-4xl font-semibold uppercase tracking-[0.06em] text-bleyd-accent hover:bg-bleyd-accent/12 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? '...' : 'Lose'}
              </Button>
            </div>

            <div className="flex justify-center pb-4">
              <Button
                type="button"
                onClick={onReport}
                disabled={isActionDisabled || isReporting || isSubmitting}
                variant="outline"
                className="h-9 rounded-[2px] border-white/40 px-8 text-[11px] uppercase tracking-[0.16em] text-white/60 hover:border-white/60 hover:text-white/85 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isReporting ? 'Reporting...' : 'Report'}
              </Button>
            </div>

            {message ? (
              <div className="border-t border-bleyd-accent/22 px-6 py-3 sm:px-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={messageTone}>Duel</Badge>
                  <p
                    className={cn(
                      'text-xs',
                      messageTone === 'warning' ? 'text-amber-200' : 'text-white/82',
                    )}
                  >
                    {message}
                  </p>
                </div>
              </div>
            ) : null}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
