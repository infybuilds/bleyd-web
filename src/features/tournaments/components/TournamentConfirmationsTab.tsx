import type { TournamentPlayerResource } from '../types/tournamentDetail'
import { CardInset } from '../../../components/ui/card'
import { formatLabelFromKey, normalizeFormatKey } from '../utils/tournamentDetail'

type TournamentConfirmationsTabProps = {
  players: TournamentPlayerResource[]
  requiresCheckIn: boolean
  checkInAdminOnly: boolean
  confirmingPlayerId: number | null
  hasCheckInWindowOpened: boolean
  hasTournamentStarted: boolean
  checkInOpensAtLabel: string | null
  onConfirmPendingPlayer: (
    player: TournamentPlayerResource,
    options?: { checkIn?: boolean },
  ) => void
}

export function TournamentConfirmationsTab({
  players,
  requiresCheckIn,
  checkInAdminOnly,
  confirmingPlayerId,
  hasCheckInWindowOpened,
  hasTournamentStarted,
  checkInOpensAtLabel,
  onConfirmPendingPlayer,
}: TournamentConfirmationsTabProps) {
  const registrationPendingPlayers = players.filter(
    (player) => normalizeFormatKey(player.status) === 'pending',
  )
  const checkInPendingPlayers =
    requiresCheckIn && checkInAdminOnly
      ? players.filter(
          (player) =>
            normalizeFormatKey(player.status) === 'active' && !player.checked_in_at,
        )
      : []

  if (registrationPendingPlayers.length === 0 && checkInPendingPlayers.length === 0) {
    return (
      <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
        No pending registration or check-in confirmations.
      </CardInset>
    )
  }

  return (
    <div className="space-y-3">
      {registrationPendingPlayers.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
            Registration Confirmations
          </p>
          {registrationPendingPlayers.map((player) => (
            <CardInset key={player.id} className="border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                    {player.user?.blader_name || `Player #${player.user_id ?? player.id}`}
                  </p>
                  <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onConfirmPendingPlayer(player)}
                  disabled={confirmingPlayerId === player.id}
                  className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/15 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirmingPlayerId === player.id ? 'Confirming…' : 'Accept registration'}
                </button>
              </div>
            </CardInset>
          ))}
        </div>
      ) : null}

      {checkInPendingPlayers.length > 0 ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
            Check-In Confirmations
          </p>
          {checkInPendingPlayers.map((player) => (
            <CardInset key={player.id} className="border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                    {player.user?.blader_name || `Player #${player.user_id ?? player.id}`}
                  </p>
                  <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onConfirmPendingPlayer(player, { checkIn: true })}
                  disabled={confirmingPlayerId === player.id || !hasCheckInWindowOpened || hasTournamentStarted}
                  className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/15 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirmingPlayerId === player.id
                    ? 'Confirming…'
                    : !hasCheckInWindowOpened
                      ? checkInOpensAtLabel
                        ? `Opens @ ${checkInOpensAtLabel}`
                        : 'Not open yet'
                      : hasTournamentStarted
                        ? 'Check-in closed'
                        : 'Confirm check-in'}
                </button>
              </div>
            </CardInset>
          ))}
        </div>
      ) : null}
    </div>
  )
}
