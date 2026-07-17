import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import type {
  TournamentEliminationStandingsRow,
  TournamentStandingsResponse,
  TournamentStandingsTable,
} from '../types/tournamentDetail'

function formatModeLabel(mode?: string | null): string {
  if (!mode) {
    return ''
  }

  return mode
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatStandingsCellValue(column: string, value: unknown): string {
  if (column === 'participant' && typeof value === 'object' && value !== null) {
    const participant = value as Record<string, unknown>
    const name = participant.display_name ?? participant.blader_name ?? `Blader #${String(participant.id ?? '?')}`

    return participant.is_guest === true ? `${String(name)} (Guest)` : String(name)
  }

  if (value === null || value === undefined || value === '') {
    return '-'
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }

  if (typeof value === 'string') {
    const normalized = value.trim()

    if (/^-?\d+(?:\.\d+)?$/.test(normalized)) {
      const parsed = Number(normalized)

      if (Number.isFinite(parsed)) {
        return String(parsed)
      }
    }

    return value
  }

  return String(value)
}

function renderStandingsTable(table: TournamentStandingsTable | null | undefined, emptyLabel: string) {
  if (!table?.columns?.length) {
    return <p className="text-sm text-white/65">{emptyLabel}</p>
  }

  const rows = table.standings ?? []
  if (rows.length === 0) {
    return <p className="text-sm text-white/65">{emptyLabel}</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85 tabular-nums">
        <thead>
          <tr>
            {table.columns.map((column) => (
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
          {rows.map((row, index) => (
            <tr key={`${row.participant_id ?? index}`}>
              {table.columns?.map((column) => {
                const value = row[column]

                return (
                  <td key={`${column}-${index}`} className="whitespace-nowrap px-2 py-2 text-white/80">
                    {formatStandingsCellValue(column, value)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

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

  if (standings?.mode === 'double_stage') {
    const groups = standings.group_stage?.groups ?? []
    const groupModeLabel = formatModeLabel(standings.group_stage?.mode)
    const finalsModeLabel = formatModeLabel(standings.finals?.mode)

    return (
      <div className="space-y-4">
        {standingsErrorMessage ? (
          <CardInset className="border-white/10">
            <p className="text-sm text-[#f2b36f]">{standingsErrorMessage}</p>
          </CardInset>
        ) : null}

        <CardInset className="border-white/10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
              Group Stage{groupModeLabel ? ` — ${groupModeLabel}` : ''}
            </p>
            {isLoadingStandings ? <Badge>Loading</Badge> : null}
          </div>
          {groups.length === 0 ? (
            <p className="text-sm text-white/65">
              Group stage standings will appear once matches are reported.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={`group-${group.group_number}`} className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
                    Group {group.group_number}
                  </p>
                  {renderStandingsTable(group, 'No matches reported yet for this group.')}
                </div>
              ))}
            </div>
          )}
        </CardInset>

        <CardInset className="border-white/10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
              Finals{finalsModeLabel ? ` — ${finalsModeLabel}` : ''}
            </p>
            <Badge>{isTournamentOngoing ? 'Live' : 'Final/Current'}</Badge>
          </div>
          {renderStandingsTable(
            standings.finals ?? null,
            'Finals standings will appear once the bracket is generated and matches are reported.',
          )}
        </CardInset>
      </div>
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
          <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85 tabular-nums">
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
      ) : (
        renderStandingsTable(standings, 'Standings will appear once matches are reported.')
      )}
    </CardInset>
  )
}
