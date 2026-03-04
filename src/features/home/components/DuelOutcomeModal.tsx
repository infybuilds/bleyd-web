import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../utils/cn'

type DuelOutcomeModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  outcome: 'win' | 'loss' | 'voided' | 'unknown'
  pointsDelta?: number | null
  opponentName: string
  canReportOpponent: boolean
  onReportOpponent: () => void
  isReportingOpponent: boolean
  reportMessage: string | null
  reportMessageTone: 'accent' | 'warning' | 'muted'
  voidedMessageOverride?: string | null
}

export function DuelOutcomeModal({
  open,
  onOpenChange,
  outcome,
  pointsDelta,
  opponentName,
  canReportOpponent,
  onReportOpponent,
  isReportingOpponent,
  reportMessage,
  reportMessageTone,
  voidedMessageOverride,
}: DuelOutcomeModalProps) {
  const title =
    outcome === 'win'
      ? 'Congratulations! You won!'
      : outcome === 'loss'
        ? 'You can do it next time!'
        : outcome === 'voided'
          ? 'This duel has been voided.'
        : 'Duel finalized.'
  const voidedMessage = voidedMessageOverride
    ?? `You kept on choosing the same option 3 times. You can report ${opponentName}.`
  const showReportAction = outcome === 'voided' && canReportOpponent
  const pointsMessage =
    outcome === 'win'
      ? (typeof pointsDelta === 'number' && pointsDelta > 0
          ? `You gained ${pointsDelta} points.`
          : 'You gained points based on your win streak (5, 10, or 15).')
      : outcome === 'loss'
        ? (typeof pointsDelta === 'number' && pointsDelta < 0
            ? `You lost ${Math.abs(pointsDelta)} points.`
            : 'You lost 5 points.')
        : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="duel-outcome-description"
        className="overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,620px)]"
      >
        <DialogTitle className="sr-only">Duel Outcome</DialogTitle>
        <DialogDescription id="duel-outcome-description" className="sr-only">
          Final duel outcome based on both players result confirmation.
        </DialogDescription>

        <div className="px-8 pb-10 pt-12 text-center">
          <p className="font-display text-4xl font-semibold uppercase tracking-[0.06em] text-bleyd-accent">
            {title}
          </p>

          {pointsMessage ? (
            <p className="mx-auto mt-4 max-w-[36rem] text-sm text-white/85">
              {pointsMessage}
            </p>
          ) : null}

          {outcome === 'voided' ? (
            <p className="mx-auto mt-5 max-w-[36rem] text-sm text-white/82">
              {voidedMessage}
            </p>
          ) : null}

          {reportMessage ? (
            <p
              className={cn(
                'mx-auto mt-4 max-w-[36rem] text-xs',
                reportMessageTone === 'warning'
                  ? 'text-amber-200'
                  : reportMessageTone === 'accent'
                    ? 'text-bleyd-accent'
                    : 'text-white/72',
              )}
            >
              {reportMessage}
            </p>
          ) : null}

          <div className="mt-8 flex justify-center gap-3">
            {showReportAction ? (
              <Button
                type="button"
                variant="outline"
                onClick={onReportOpponent}
                disabled={isReportingOpponent}
                className="h-10 rounded-sm px-6 text-xs uppercase tracking-[0.14em]"
              >
                {isReportingOpponent ? 'Reporting...' : `Report ${opponentName}`}
              </Button>
            ) : null}
            <Button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-sm px-6 text-xs uppercase tracking-[0.14em]"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
