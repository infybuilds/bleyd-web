import { Plus } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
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

type TournamentStationsTabProps = {
  stations: TournamentStationResource[]
  matches: TournamentMatchResource[]
  playerNameById: Map<number, string>
  isOrganizerOwner: boolean
  isTournamentOngoing: boolean
  isStationDialogOpen: boolean
  isCreatingStation: boolean
  createStationErrorMessage: string | null
  assigningMatchToStation: number | null
  stationAssignErrors: Record<number, string>
  onStationDialogOpenChange: (open: boolean) => void
  onCreateStation: (input: { name: string; is_active?: boolean }) => Promise<boolean>
  onAssignMatchToStation: (stationId: number, matchId: number) => void
}

export function TournamentStationsTab({
  stations,
  matches,
  playerNameById,
  isOrganizerOwner,
  isTournamentOngoing,
  isStationDialogOpen,
  isCreatingStation,
  createStationErrorMessage,
  assigningMatchToStation,
  stationAssignErrors,
  onStationDialogOpenChange,
  onCreateStation,
  onAssignMatchToStation,
}: TournamentStationsTabProps) {
  const canCreateStations = isOrganizerOwner

  if (stations.length === 0) {
    return (
      <div className="space-y-3">
        <CardInset
          className={
            canCreateStations
              ? 'border-dashed border-bleyd-accent/30 bg-bleyd-accent/[0.04] px-4 py-8 text-center'
              : 'border-white/10 px-4 py-8 text-center'
          }
        >
          {canCreateStations ? (
            <div className="space-y-3">
              <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent">
                <Plus className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                  No Stations Yet
                </p>
                <p className="mx-auto max-w-md text-sm leading-6 text-white/65">
                  Create your first station so organizers can assign tournament matches to a
                  specific table or battle area.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => onStationDialogOpenChange(true)}
                className="rounded-sm px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                <Plus className="size-4" aria-hidden="true" />
                Create Station
              </Button>
            </div>
          ) : (
            <p className="text-sm text-white/65">No stations configured for this tournament yet.</p>
          )}
        </CardInset>

        <TournamentStationDialog
          open={isStationDialogOpen}
          onOpenChange={onStationDialogOpenChange}
          isSubmitting={isCreatingStation}
          errorMessage={createStationErrorMessage}
          onSubmit={onCreateStation}
        />
      </div>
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
    <div className="space-y-3">
      {canCreateStations ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/20 px-3 py-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/58">
              Station Control
            </p>
            <p className="text-sm text-white/72">
              Create stations for tables, stadium areas, or broadcast setups.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => onStationDialogOpenChange(true)}
            className="rounded-sm px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
          >
            <Plus className="size-4" aria-hidden="true" />
            Create Station
          </Button>
        </div>
      ) : null}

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

      <TournamentStationDialog
        open={isStationDialogOpen}
        onOpenChange={onStationDialogOpenChange}
        isSubmitting={isCreatingStation}
        errorMessage={createStationErrorMessage}
        onSubmit={onCreateStation}
      />
    </div>
  )
}
