import { useMemo, useState } from 'react'
import { CirclePlus, FileText, Link2, PencilLine, Rows3 } from 'lucide-react'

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

function getMatchLabel(match: TournamentMatchResource, playerNameById: Map<number, string>) {
  const participant1 = resolveMatchParticipantName(match, playerNameById, 1)
  const participant2 = resolveMatchParticipantName(match, playerNameById, 2)
  const matchReference = match.match_number ?? match.id

  return `Match ${matchReference}: ${participant1} vs ${participant2}`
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
  const [selectedMatchByStationId, setSelectedMatchByStationId] = useState<Record<number, number>>({})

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

  const unassignedPendingMatches = useMemo(
    () =>
      matches.filter(
        (match) => !match.station_id && normalizeFormatKey(match.status) === 'pending',
      ),
    [matches],
  )

  const canCreateStations = isOrganizerOwner
  const canAssignStations = isOrganizerOwner && isTournamentOngoing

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
            className="group flex min-h-[18rem] flex-col items-center justify-center rounded-md border border-dashed border-bleyd-accent/26 bg-[radial-gradient(circle_at_top,rgba(75,255,240,0.08),transparent_55%),linear-gradient(180deg,rgba(10,16,24,0.88),rgba(5,8,13,0.96))] px-5 text-center transition hover:border-bleyd-accent/48 hover:bg-[radial-gradient(circle_at_top,rgba(75,255,240,0.13),transparent_55%),linear-gradient(180deg,rgba(10,16,24,0.94),rgba(5,8,13,0.98))]"
          >
            <span className="flex size-16 items-center justify-center rounded-full border border-bleyd-accent/30 bg-bleyd-accent/8 text-bleyd-accent transition group-hover:scale-[1.03] group-hover:border-bleyd-accent/50 group-hover:bg-bleyd-accent/12">
              <CirclePlus className="size-8" aria-hidden="true" />
            </span>
            <p className="mt-5 text-sm font-semibold uppercase tracking-[0.14em] text-white">
              Create New Station
            </p>
            <p className="mt-2 max-w-[17rem] text-sm leading-6 text-white/60">
              Add a battle area, stream table, or organizer booth and keep its setup details ready
              for match assignment.
            </p>
          </button>
        ) : null}

        {stations.map((station) => {
          const stationMatches = stationMatchGroups.get(station.id) ?? []
          const assignedMatchCount = stationMatches.length
          const featuredMatch =
            stationMatches.find((match) => normalizeFormatKey(match.status) === 'ongoing') ??
            stationMatches.find((match) => normalizeFormatKey(match.status) === 'pending') ??
            stationMatches.at(-1) ??
            null
          const selectedMatchId = selectedMatchByStationId[station.id] ?? 0
          const selectedMatchStillAvailable = unassignedPendingMatches.some(
            (match) => match.id === selectedMatchId,
          )
          const assignError = stationAssignErrors[station.id] ?? null
          const isAssigning = assigningMatchToStation === station.id
          const isAnotherStationAssigning =
            assigningMatchToStation !== null && assigningMatchToStation !== station.id

          return (
            <CardInset
              key={station.id}
              className="flex min-h-[18rem] flex-col overflow-hidden border-white/10 bg-[linear-gradient(180deg,rgba(12,16,22,0.92),rgba(7,10,15,0.96))] p-0"
            >
              <div className="flex items-start justify-between border-b border-white/8 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold uppercase tracking-[0.13em] text-white">
                    {station.name || `Station #${station.id}`}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={station.is_active ? 'accent' : 'warning'}>
                      {station.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Badge>Assigned: {assignedMatchCount}</Badge>
                  </div>
                </div>

                {canCreateStations ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenEditStationDialog(station)}
                    className="h-8 rounded-md border border-white/12 bg-black/20 px-2.5 text-white/72 hover:border-bleyd-accent/45 hover:bg-bleyd-accent/10 hover:text-white"
                  >
                    <PencilLine className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Edit {station.name || `Station ${station.id}`}</span>
                  </Button>
                ) : null}
              </div>

              <div className="flex flex-1 flex-col gap-3 px-4 py-4">
                <div className="rounded-md border border-white/8 bg-black/24 p-3">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/58">
                    <Rows3 className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                    Assignment
                  </div>
                  {featuredMatch ? (
                    <>
                      <p className="mt-2 text-sm leading-6 text-white">
                        {getMatchLabel(featuredMatch, playerNameById)}
                      </p>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-white/46">
                        {assignedMatchCount === 1
                          ? '1 match linked to this station'
                          : `${assignedMatchCount} matches linked to this station`}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm italic text-white/52">No assigned match yet.</p>
                  )}
                </div>

                {station.live_stream_url ? (
                  <a
                    href={station.live_stream_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-bleyd-accent transition hover:text-white"
                  >
                    <Link2 className="size-4" aria-hidden="true" />
                    Live Stream
                  </a>
                ) : null}

                {station.description ? (
                  <div className="rounded-md border border-white/8 bg-black/18 p-3">
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/58">
                      <FileText className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                      Details
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-white/68">
                      {station.description}
                    </p>
                  </div>
                ) : null}

                {canAssignStations ? (
                  <div className="mt-auto rounded-md border border-white/8 bg-black/22 p-3">
                    <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                      Pending Matches
                    </label>
                    <select
                      value={selectedMatchStillAvailable ? String(selectedMatchId) : ''}
                      disabled={isAssigning || isAnotherStationAssigning || unassignedPendingMatches.length === 0}
                      onChange={(event) => {
                        const nextMatchId = Number(event.target.value)
                        setSelectedMatchByStationId((current) => ({
                          ...current,
                          [station.id]: nextMatchId,
                        }))
                      }}
                      className="w-full rounded-md border border-white/14 bg-black/40 px-3 py-2 text-xs text-white/86 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/60 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <option value="">
                        {unassignedPendingMatches.length === 0
                          ? 'No unassigned pending matches'
                          : 'Select a pending match'}
                      </option>
                      {unassignedPendingMatches.map((match) => (
                        <option key={match.id} value={match.id}>
                          {getMatchLabel(match, playerNameById)}
                        </option>
                      ))}
                    </select>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/42">
                        {isTournamentOngoing
                          ? 'Assignments available while tournament is ongoing'
                          : 'Assignments open when the tournament starts'}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          !selectedMatchStillAvailable ||
                          isAssigning ||
                          isAnotherStationAssigning ||
                          unassignedPendingMatches.length === 0
                        }
                        onClick={() => {
                          if (!selectedMatchStillAvailable) {
                            return
                          }

                          onAssignMatchToStation(station.id, selectedMatchId)
                        }}
                        className="rounded-md px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
                      >
                        {isAssigning ? 'Assigning…' : 'Assign Match'}
                      </Button>
                    </div>

                    {assignError ? (
                      <p className="mt-2 text-[11px] text-[#f2b36f]">{assignError}</p>
                    ) : null}
                  </div>
                ) : null}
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
