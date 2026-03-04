import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../utils/cn'
import type { DuelResource } from '../services/homepageService'

type DuelInProgressModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  duel: DuelResource | null
  currentDuelSeat: 'challenged' | 'challenger' | 'unknown'
  primaryLabel: string
  primaryDisabled: boolean
  onPrimaryAction: () => void
}

export function DuelInProgressModal({
  open,
  onOpenChange,
  duel,
  currentDuelSeat,
  primaryLabel,
  primaryDisabled,
  onPrimaryAction,
}: DuelInProgressModalProps) {
  if (!duel) {
    return null
  }

  const leftPlayerName =
    duel.challenger?.username ??
    duel.challenger?.name ??
    'Player 1'
  const rightPlayerName =
    duel.user?.username ??
    duel.user?.name ??
    'Player 2'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="duel-progress-description"
        className="overflow-hidden rounded-none border border-bleyd-accent/70 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,720px)]"
      >
        <DialogTitle className="sr-only">Duel In Progress</DialogTitle>
        <DialogDescription id="duel-progress-description" className="sr-only">
          Active duel state between both players.
        </DialogDescription>

        <div className="px-6 pb-7 pt-9 sm:px-8">
          <h2 className="text-center font-display text-5xl font-semibold uppercase leading-[0.8] tracking-[0.04em] text-white sm:text-6xl">
            Duel In
            <br />
            Progress
          </h2>

          <div className="mt-12 grid grid-cols-[1fr_auto_1fr] items-center gap-5">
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

          <div className="mt-12 flex justify-center">
            <Button
              onClick={onPrimaryAction}
              disabled={primaryDisabled}
              className={cn(
                'h-13 min-w-[220px] rounded-[3px] border text-2xl font-semibold uppercase tracking-[0.06em] shadow-none sm:min-w-[260px]',
                primaryDisabled &&
                  'cursor-not-allowed border-bleyd-accent/45 bg-transparent text-white/88',
              )}
            >
              {primaryLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
