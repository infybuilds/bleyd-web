import { Card, CardContent } from '../../../components/ui/card'

type TournamentViewerAccessCardProps = {
  show: boolean
  viewerAccessMessage: string | null
  showAdminCannotRegisterNote: boolean
  canSelfCheckIn: boolean
  canSelfCheckInNow: boolean
  hasCheckInWindowOpened: boolean
  checkInOpensAtLabel: string | null
  hasTournamentStarted: boolean
  isCheckingInTournament: boolean
  onSelfCheckInTournament: () => void
  canRegisterToTournament: boolean
  isRegisteringTournament: boolean
  onRegisterTournament: () => void
}

export function TournamentViewerAccessCard({
  show,
  viewerAccessMessage,
  showAdminCannotRegisterNote,
  canSelfCheckIn,
  canSelfCheckInNow,
  hasCheckInWindowOpened,
  checkInOpensAtLabel,
  hasTournamentStarted,
  isCheckingInTournament,
  onSelfCheckInTournament,
  canRegisterToTournament,
  isRegisteringTournament,
  onRegisterTournament,
}: TournamentViewerAccessCardProps) {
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
                  : hasTournamentStarted
                    ? 'Check-in closed'
                    : 'Check in'}
            </button>
          ) : null}
          {canRegisterToTournament ? (
            <button
              type="button"
              onClick={onRegisterTournament}
              disabled={isRegisteringTournament}
              className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isRegisteringTournament ? 'Registering…' : 'Register'}
            </button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
