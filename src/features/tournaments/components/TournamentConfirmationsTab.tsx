import type { TournamentPlayerResource } from '../types/tournamentDetail'
import { CardInset } from '../../../components/ui/card'
import { formatLabelFromKey, normalizeFormatKey } from '../utils/tournamentDetail'
import { TournamentParticipantName } from './TournamentParticipantName'

type TournamentConfirmationsTabProps = {
  players: TournamentPlayerResource[]
  requiresCheckIn: boolean
  checkInAdminOnly: boolean
  confirmingPlayerId: number | null
  hasCheckInWindowOpened: boolean
  isTournamentStarted: boolean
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
  isTournamentStarted,
  checkInOpensAtLabel,
  onConfirmPendingPlayer,
}: TournamentConfirmationsTabProps) {
  const registrationPendingPlayers = players.filter(
    (player) => !player.is_guest && normalizeFormatKey(player.status) === 'pending',
  )
  const checkInPendingPlayers =
    requiresCheckIn && checkInAdminOnly
      ? players.filter(
          (player) => {
            const status = normalizeFormatKey(player.status)

            return (
              !player.checked_in_at &&
              (status === 'active' || (player.is_guest === true && status === 'pending'))
            )
          },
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
                  <TournamentParticipantName
                    player={player}
                    className="text-sm font-semibold uppercase tracking-[0.12em] text-white"
                  />
                  <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                  {player.payment_proof_url ? (
                    <a
                      href={player.payment_proof_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-bleyd-accent transition hover:text-bleyd-accent/80 hover:underline"
                    >
                      View payment proof
                    </a>
                  ) : null}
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
                  <TournamentParticipantName
                    player={player}
                    className="text-sm font-semibold uppercase tracking-[0.12em] text-white"
                  />
                  <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onConfirmPendingPlayer(player, { checkIn: true })}
                  disabled={confirmingPlayerId === player.id || !hasCheckInWindowOpened || isTournamentStarted}
                  className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/15 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirmingPlayerId === player.id
                    ? 'Confirming…'
                    : !hasCheckInWindowOpened
                      ? checkInOpensAtLabel
                        ? `Opens @ ${checkInOpensAtLabel}`
                        : 'Not open yet'
                      : isTournamentStarted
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
