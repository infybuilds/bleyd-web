import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import type { DuelResource } from '../services/homepageService'

type IncomingDuelInviteModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  duel: DuelResource | null
  onAccept: () => void
  onDecline: () => void
  isAccepting: boolean
  isDeclining: boolean
}

export function IncomingDuelInviteModal({
  open,
  onOpenChange,
  duel,
  onAccept,
  onDecline,
  isAccepting,
  isDeclining,
}: IncomingDuelInviteModalProps) {
  if (!duel) {
    return null
  }

  const challengerName =
    duel.challenger?.username ??
    duel.challenger?.name ??
    'Another player'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="incoming-duel-description"
        className="border border-bleyd-accent/55 bg-[#010b0c] text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_30px_80px_rgba(0,0,0,0.72)] sm:max-w-[min(92vw,26rem)]"
      >
        <DialogTitle className="text-center font-display text-2xl uppercase tracking-[0.1em] text-white">
          Duel Invite
        </DialogTitle>
        <DialogDescription
          id="incoming-duel-description"
          className="space-y-2 text-center text-sm text-white/75"
        >
          <Badge tone="accent" className="rounded-sm px-2 py-0.5 text-[9px]">
            Incoming
          </Badge>
          <p>
            <span className="font-semibold text-bleyd-accent">{challengerName}</span>{' '}
            invited you to a duel.
          </p>
        </DialogDescription>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button
            variant="muted"
            size="sm"
            onClick={onDecline}
            disabled={isAccepting || isDeclining}
            className="h-9 rounded-sm text-[10px] uppercase tracking-[0.14em]"
          >
            {isDeclining ? 'Declining...' : 'Decline'}
          </Button>
          <Button
            size="sm"
            onClick={onAccept}
            disabled={isAccepting || isDeclining}
            className="h-9 rounded-sm text-[10px] uppercase tracking-[0.14em]"
          >
            {isAccepting ? 'Accepting...' : 'Accept'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
