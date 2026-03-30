import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import type {
  TournamentMatchResource,
  TournamentStationResource,
} from '../types/tournamentDetail'
import {
  normalizeFormatKey,
  resolveMatchParticipantName,
} from '../utils/tournamentDetail'

type TournamentStationsTabProps = {
  stations: TournamentStationResource[]
  matches: TournamentMatchResource[]
  playerNameById: Map<number, string>
  isOrganizerOwner: boolean
  isTournamentOngoing: boolean
  assigningMatchToStation: number | null
  stationAssignErrors: Record<number, string>
  onAssignMatchToStation: (stationId: number, matchId: number) => void
}

export function TournamentStationsTab({
  stations,
  matches,
  playerNameById,
  isOrganizerOwner,
  isTournamentOngoing,
  assigningMatchToStation,
  stationAssignErrors,
  onAssignMatchToStation,
}: TournamentStationsTabProps) {
  if (stations.length === 0) {
    return (
      <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
        No stations configured for this tournament yet.
      </CardInset>
    )
  }

  const stationMatchCount = new Map<number, number>()
  matches.forEach((match) => {
    if (!match.station_id) {
      return
    }

    stationMatchCount.set(match.station_id, (stationMatchCount.get(match.station_id) ?? 0) + 1)
  })

  const unassignedPendingMatches = matches.filter(
    (match) => !match.station_id && normalizeFormatKey(match.status) === 'pending',
  )

  const canAssignStations = isOrganizerOwner && isTournamentOngoing

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {stations.map((station) => {
        const usage = stationMatchCount.get(station.id) ?? 0
        const isAssigning = assigningMatchToStation === station.id
        const assignError = stationAssignErrors[station.id] ?? null

        return (
          <CardInset key={station.id} className="border-white/10">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {station.name || `Station #${station.id}`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone={station.is_active ? 'accent' : 'warning'}>
                {station.is_active ? 'Active' : 'Inactive'}
              </Badge>
              <Badge>Matches: {usage}</Badge>
            </div>
            {canAssignStations ? (
              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-white/60">
                  Assign match
                </label>
                <select
                  disabled={isAssigning || assigningMatchToStation !== null}
                  defaultValue=""
                  onChange={(event) => {
                    const matchId = Number(event.target.value)
                    if (matchId) {
                      onAssignMatchToStation(station.id, matchId)
                      event.target.value = ''
                    }
                  }}
                  className="w-full rounded-sm border border-white/15 bg-black/35 px-2 py-1.5 text-xs text-white/85 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/60 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="" disabled>
                    {isAssigning ? 'Assigning…' : '— Select a pending match —'}
                  </option>
                  {unassignedPendingMatches.map((match) => {
                    const p1 = resolveMatchParticipantName(match, playerNameById, 1)
                    const p2 = resolveMatchParticipantName(match, playerNameById, 2)
                    return (
                      <option key={match.id} value={match.id}>
                        Match {match.match_number ?? match.id}: {p1} vs {p2}
                      </option>
                    )
                  })}
                  {unassignedPendingMatches.length === 0 ? (
                    <option disabled value="">
                      No unassigned pending matches
                    </option>
                  ) : null}
                </select>
                {assignError ? (
                  <p className="mt-1 text-[11px] text-[#f2b36f]">{assignError}</p>
                ) : null}
              </div>
            ) : null}
          </CardInset>
        )
      })}
    </div>
  )
}
