import { Badge } from '../../../components/ui/badge'
import type { TournamentPlayerResource } from '../types/tournamentDetail'
import { getTournamentPlayerDisplayName } from '../utils/tournamentDetailDerived'

type TournamentParticipantNameProps = {
  player: TournamentPlayerResource
  className?: string
}

export function TournamentParticipantName({ player, className }: TournamentParticipantNameProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ''}`.trim()}>
      <span>{getTournamentPlayerDisplayName(player)}</span>
      {player.is_guest ? (
        <Badge className="px-1.5 py-0 text-[8px] tracking-[0.1em]" tone="warning">
          Guest
        </Badge>
      ) : null}
    </span>
  )
}
