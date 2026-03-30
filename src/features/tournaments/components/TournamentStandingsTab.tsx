import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import type {
  TournamentEliminationStandingsRow,
  TournamentStandingsResponse,
} from '../types/tournamentDetail'

type TournamentStandingsTabProps = {
  canLoadStandings: boolean
  isEliminationFormat: boolean
  eliminationStandingsRows: TournamentEliminationStandingsRow[]
  isTournamentOngoing: boolean
  isLoadingStandings: boolean
  standingsErrorMessage: string | null
  standings: TournamentStandingsResponse | null
}

export function TournamentStandingsTab({
  canLoadStandings,
  isEliminationFormat,
  eliminationStandingsRows,
  isTournamentOngoing,
  isLoadingStandings,
  standingsErrorMessage,
  standings,
}: TournamentStandingsTabProps) {
  if (!canLoadStandings && !isEliminationFormat) {
    return (
      <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
        Standings are currently available for Swiss, Round Robin, Single Elimination, and Double
        Elimination tournaments.
      </CardInset>
    )
  }

  if (isEliminationFormat) {
    if (eliminationStandingsRows.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          Standings will appear once players are registered.
        </CardInset>
      )
    }

    return (
      <CardInset className="border-white/10">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
            Standings
          </p>
          <Badge>{isTournamentOngoing ? 'Live' : 'Final/Current'}</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
            <thead>
              <tr>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Rank
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Participant
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  W-L-D
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Score
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Status
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Seed
                </th>
                <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                  Check-In
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {eliminationStandingsRows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.rank ?? '-'}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.name}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.record}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.scoreLabel}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.status}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.seed ?? '-'}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-white/80">
                    {row.checkedInAt ? 'Checked In' : 'Not Checked In'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardInset>
    )
  }

  return (
    <CardInset className="border-white/10">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
          Standings
        </p>
        {isLoadingStandings ? <Badge>Loading</Badge> : null}
      </div>
      {standingsErrorMessage ? (
        <p className="text-sm text-[#f2b36f]">{standingsErrorMessage}</p>
      ) : standings?.columns?.length ? (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
            <thead>
              <tr>
                {standings.columns.map((column) => (
                  <th
                    key={column}
                    className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]"
                  >
                    {column.replace(/_/g, ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {(standings.standings ?? []).map((row, index) => (
                <tr key={`${row.participant_id ?? index}`}>
                  {standings.columns?.map((column) => {
                    const value = row[column]
                    const participant =
                      column === 'participant' && typeof value === 'object' && value !== null
                        ? (value as Record<string, unknown>).blader_name ??
                          `Player #${String((value as Record<string, unknown>).id ?? '?')}`
                        : value

                    return (
                      <td key={`${column}-${index}`} className="whitespace-nowrap px-2 py-2 text-white/80">
                        {participant === null || participant === undefined || participant === ''
                          ? '-'
                          : String(participant)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-white/65">Standings will appear once matches are reported.</p>
      )}
    </CardInset>
  )
}
