import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Play, SquarePen, Trophy, UserRound } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { routePaths } from '../../../routes/route-paths'

type TournamentDetailHeaderProps = {
  idOrSlug: string | null
  title: string
  playersCount: number
  typeLabel: string
  statusLabel: string
  scheduleLabel: string
  isOrganizerOwner: boolean
  showEditButton: boolean
  isStartingTournament: boolean
  isTournamentOngoing: boolean
  canStartTournament: boolean
  onStartTournament: () => void
}

export function TournamentDetailHeader({
  idOrSlug,
  title,
  playersCount,
  typeLabel,
  statusLabel,
  scheduleLabel,
  isOrganizerOwner,
  showEditButton,
  isStartingTournament,
  isTournamentOngoing,
  canStartTournament,
  onStartTournament,
}: TournamentDetailHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="space-y-1">
        <Link
          to={routePaths.tournaments}
          className="inline-flex items-center gap-1 text-xs text-white/70 transition hover:text-white"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back
        </Link>
        <h1 className="font-display text-xl uppercase tracking-[0.12em] text-white sm:text-2xl">
          {title}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-white/78">
          <span className="inline-flex items-center gap-1">
            <UserRound className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
            Players: {playersCount}
          </span>
          <span className="hidden text-white/35 sm:inline">•</span>
          <span className="inline-flex items-center gap-1">
            <Trophy className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
            Type: {typeLabel}
          </span>
          <span className="hidden text-white/35 sm:inline">•</span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
            {scheduleLabel}
          </span>
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        <Badge tone="muted">{statusLabel}</Badge>
        {showEditButton && idOrSlug ? (
          <Link
            to={routePaths.tournamentEdit(idOrSlug)}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/25 bg-transparent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/88 transition hover:border-white/45 hover:text-white"
          >
            <SquarePen className="size-3.5" aria-hidden="true" />
            Edit
          </Link>
        ) : null}
        {isOrganizerOwner ? (
          <button
            type="button"
            onClick={onStartTournament}
            disabled={!canStartTournament || isStartingTournament}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-transparent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/88 transition disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play className="size-3.5" aria-hidden="true" />
            {isStartingTournament ? 'Starting…' : isTournamentOngoing ? 'Started' : 'Start'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
