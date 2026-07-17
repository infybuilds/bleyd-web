import { useMemo } from 'react'
import { CirclePlus, Settings } from 'lucide-react'

import logoOnly from '../../../assets/branding/logo-only.png'
import { CardInset } from '../../../components/ui/card'
import { TournamentStationDialog } from './TournamentStationDialog'
import type {
  TournamentMatchResource,
  TournamentStationResource,
} from '../types/tournamentDetail'
import {
  normalizeFormatKey,
  resolveMatchParticipantName,
} from '../utils/tournamentDetail'

type TournamentStationDialogInput = {
  name: string
  live_stream_url?: string | null
  description?: string | null
  is_active?: boolean
}

type TournamentStationsTabProps = {
  stations: TournamentStationResource[]
  matches: TournamentMatchResource[]
  playerNameById: Map<number, string>
  isOrganizerOwner: boolean
  isTournamentOngoing: boolean
  isStationDialogOpen: boolean
  stationDialogMode: 'create' | 'edit'
  editingStation: TournamentStationResource | null
  isSavingStation: boolean
  isDeletingStation: boolean
  stationDialogErrorMessage: string | null
  assigningMatchToStation: number | null
  stationAssignErrors: Record<number, string>
  onOpenCreateStationDialog: () => void
  onOpenEditStationDialog: (station: TournamentStationResource) => void
  onStationDialogOpenChange: (open: boolean) => void
  onSubmitStationDialog: (input: TournamentStationDialogInput) => Promise<boolean>
  onDeleteStation: () => Promise<boolean>
  onAssignMatchToStation: (stationId: number, matchId: number) => void
}

export function TournamentStationsTab({
  stations,
  matches,
  playerNameById,
  isOrganizerOwner,
  isTournamentOngoing,
  isStationDialogOpen,
  stationDialogMode,
  editingStation,
  isSavingStation,
  isDeletingStation,
  stationDialogErrorMessage,
  assigningMatchToStation,
  stationAssignErrors,
  onOpenCreateStationDialog,
  onOpenEditStationDialog,
  onStationDialogOpenChange,
  onSubmitStationDialog,
  onDeleteStation,
  onAssignMatchToStation,
}: TournamentStationsTabProps) {
  const stationMatchGroups = useMemo(() => {
    const next = new Map<number, TournamentMatchResource[]>()

    matches.forEach((match) => {
      if (!match.station_id) {
        return
      }

      const current = next.get(match.station_id) ?? []
      current.push(match)
      next.set(match.station_id, current)
    })

    next.forEach((group) => {
      group.sort((left, right) => {
        const leftOrder = left.match_number ?? left.id
        const rightOrder = right.match_number ?? right.id
        return leftOrder - rightOrder
      })
    })

    return next
  }, [matches])

  const assignableMatches = useMemo(
    () =>
      matches
        .filter((match) => {
          const status = normalizeFormatKey(match.status)

          return (
            match.station_id == null &&
            match.is_bye !== true &&
            (status === 'pending' || status === 'ongoing') &&
            match.participant1_id != null &&
            match.participant2_id != null
          )
        })
        .sort((left, right) => {
          const roundDifference =
            (left.round?.round_number ?? Number.MAX_SAFE_INTEGER) -
            (right.round?.round_number ?? Number.MAX_SAFE_INTEGER)

          if (roundDifference !== 0) {
            return roundDifference
          }

          return (left.match_number ?? left.id) - (right.match_number ?? right.id)
        }),
    [matches],
  )

  const canCreateStations = isOrganizerOwner

  if (!canCreateStations && stations.length === 0) {
    return (
      <CardInset className="border-white/10 px-4 py-8 text-center">
        <p className="text-sm text-white/65">No stations configured for this tournament yet.</p>
      </CardInset>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {canCreateStations ? (
          <button
            type="button"
            onClick={onOpenCreateStationDialog}
            className="group flex flex-col items-center justify-center rounded-md border border-dashed border-bleyd-accent/26 bg-[radial-gradient(circle_at_top,rgba(75,255,240,0.08),transparent_55%),linear-gradient(180deg,rgba(10,16,24,0.88),rgba(5,8,13,0.96))] px-5 py-8 text-center transition hover:border-bleyd-accent/48 hover:bg-[radial-gradient(circle_at_top,rgba(75,255,240,0.13),transparent_55%),linear-gradient(180deg,rgba(10,16,24,0.94),rgba(5,8,13,0.98))]"
          >
            <span className="flex size-10 items-center justify-center rounded-full border border-bleyd-accent/30 bg-bleyd-accent/8 text-bleyd-accent transition group-hover:scale-[1.03] group-hover:border-bleyd-accent/50 group-hover:bg-bleyd-accent/12">
              <CirclePlus className="size-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold uppercase tracking-[0.14em] text-white">
              Create New Station
            </p>
          </button>
        ) : null}

        {stations.map((station) => {
          const stationMatches = stationMatchGroups.get(station.id) ?? []
          const featuredMatch =
            stationMatches.find((match) => normalizeFormatKey(match.status) === 'ongoing') ??
            stationMatches.find((match) => normalizeFormatKey(match.status) === 'pending') ??
            stationMatches.at(-1) ??
            null
          const p1Name = featuredMatch
            ? resolveMatchParticipantName(featuredMatch, playerNameById, 1)
            : null
          const p2Name = featuredMatch
            ? resolveMatchParticipantName(featuredMatch, playerNameById, 2)
            : null
          const roundLabel = featuredMatch?.round?.round_number != null
            ? `Round ${featuredMatch.round.round_number}`
            : featuredMatch
              ? `Match ${featuredMatch.match_number ?? featuredMatch.id}`
              : null

          return (
            <CardInset
              key={station.id}
              className="flex flex-col justify-between overflow-hidden border-white/10 bg-[linear-gradient(180deg,rgba(12,16,22,0.92),rgba(7,10,15,0.96))] p-0"
            >
              <div className="px-4 pt-4 pb-3">
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {station.name || `Station #${station.id}`}
                    </p>
                    <p className="mt-0.5 text-xs text-white/50">
                      {roundLabel ?? 'No match assigned'}
                    </p>
                  </div>

                  {canCreateStations ? (
                    <button
                      type="button"
                      onClick={() => onOpenEditStationDialog(station)}
                      className="shrink-0 p-1 text-white/40 transition hover:text-white/70"
                    >
                      <Settings className="size-4" aria-hidden="true" />
                      <span className="sr-only">Edit {station.name || `Station ${station.id}`}</span>
                    </button>
                  ) : null}
                </div>

                {featuredMatch ? (
                  <div className="mt-3 space-y-1.5">
                    {[p1Name, p2Name].map((name, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <img
                          src={logoOnly}
                          alt=""
                          className="size-5 shrink-0 rounded-full object-contain"
                        />
                        <span className="truncate text-sm text-white/80">{name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs italic text-white/40">No assigned match yet.</p>
                    {canCreateStations && isTournamentOngoing ? (
                      <label className="block space-y-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">
                          Assign ready match
                        </span>
                        <select
                          aria-label={`Assign match to ${station.name || `Station ${station.id}`}`}
                          value=""
                          onChange={(event) => {
                            const matchId = Number(event.target.value)
                            if (Number.isInteger(matchId) && matchId > 0) {
                              onAssignMatchToStation(station.id, matchId)
                            }
                          }}
                          disabled={
                            station.is_active === false ||
                            assigningMatchToStation !== null ||
                            assignableMatches.length === 0
                          }
                          className="h-9 w-full rounded-md border border-white/14 bg-black/35 px-2 text-xs text-white outline-none transition focus:border-bleyd-accent/55 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">
                            {assignableMatches.length === 0
                              ? 'No ready matches available'
                              : 'Select a match…'}
                          </option>
                          {assignableMatches.map((match) => {
                            const round = match.round?.round_number
                            const matchNumber = match.match_number ?? match.id
                            const participant1 = resolveMatchParticipantName(match, playerNameById, 1)
                            const participant2 = resolveMatchParticipantName(match, playerNameById, 2)
                            const prefix = round != null
                              ? `Round ${round} · Match ${matchNumber}`
                              : `Match ${matchNumber}`

                            return (
                              <option key={match.id} value={match.id}>
                                {prefix} · {participant1} vs {participant2}
                              </option>
                            )
                          })}
                        </select>
                      </label>
                    ) : null}
                    {stationAssignErrors[station.id] ? (
                      <p className="text-xs text-[#f2b36f]" role="alert">
                        {stationAssignErrors[station.id]}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="px-4 pb-4">
                <button
                  type="button"
                  onClick={() => onOpenEditStationDialog(station)}
                  className="w-full rounded-full bg-white/8 py-2 text-xs font-medium text-white/70 transition hover:bg-white/14 hover:text-white"
                >
                  View more details
                </button>
              </div>
            </CardInset>
          )
        })}
      </div>

      <TournamentStationDialog
        key={`${stationDialogMode}-${editingStation?.id ?? 'new'}-${isStationDialogOpen ? 'open' : 'closed'}`}
        open={isStationDialogOpen}
        mode={stationDialogMode}
        station={editingStation}
        onOpenChange={onStationDialogOpenChange}
        isSubmitting={isSavingStation}
        isDeleting={isDeletingStation}
        errorMessage={stationDialogErrorMessage}
        onSubmit={onSubmitStationDialog}
        onDelete={onDeleteStation}
      />
    </div>
  )
}
