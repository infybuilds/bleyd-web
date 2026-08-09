import { Link } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Globe2, Lock, Play, ShieldCheck, SquarePen, Trash2, Trophy, UserRound } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { routePaths } from '../../../routes/route-paths'
import { formatPlayerCap } from '../utils/playerCap'

type TournamentDetailHeaderProps = {
  idOrSlug: string | null
  title: string
  playersCount: number
  maxPlayers: number | null
  typeLabel: string
  statusLabel: string
  isPrivate: boolean
  scheduleLabel: string
  isOrganizerOwner: boolean
  isSupervising?: boolean
  canDeleteTournament: boolean
  isDeletingTournament: boolean
  showEditButton: boolean
  isStartingTournament: boolean
  isTournamentOngoing: boolean
  canStartTournament: boolean
  canEndTournament: boolean
  isEndingTournament: boolean
  onBack: () => void
  onOpenDeleteDialog: () => void
  onStartTournament: () => void
  onEndTournament: () => void
}

export function TournamentDetailHeader({
  idOrSlug,
  title,
  playersCount,
  maxPlayers,
  typeLabel,
  statusLabel,
  isPrivate,
  scheduleLabel,
  isOrganizerOwner,
  isSupervising = false,
  canDeleteTournament,
  isDeletingTournament,
  showEditButton,
  isStartingTournament,
  isTournamentOngoing,
  canStartTournament,
  canEndTournament,
  isEndingTournament,
  onBack,
  onOpenDeleteDialog,
  onStartTournament,
  onEndTournament,
}: TournamentDetailHeaderProps) {
  const showEndBattleAction = isTournamentOngoing && canEndTournament

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="space-y-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-sm text-xs text-white/70 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back
        </button>
        <h1 className="font-display text-xl uppercase tracking-[0.12em] text-white sm:text-2xl">
          {title}
        </h1>
        <div className="flex flex-wrap items-start gap-x-2 gap-y-1.5 text-sm text-white/78">
          <span className="inline-flex items-start gap-1.5">
            <UserRound className="mt-0.5 size-3.5 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
            Bladers: {formatPlayerCap(playersCount, maxPlayers)}
          </span>
          <span className="hidden text-white/35 sm:inline">•</span>
          <span className="inline-flex items-start gap-1.5">
            <Trophy className="mt-0.5 size-3.5 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
            Type: {typeLabel}
          </span>
          <span className="hidden text-white/35 sm:inline">•</span>
          <span className="inline-flex max-w-full items-start gap-1.5">
            <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
            <span className="leading-5">{scheduleLabel}</span>
          </span>
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        {isSupervising ? (
          <span
            className="inline-flex h-8 items-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/12 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent"
            title="You are managing this tournament as an admin/moderator. Money actions stay with the organizer."
          >
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Supervisory mode
          </span>
        ) : null}
        {isPrivate ? (
          <span className="inline-flex h-8 items-center gap-1 rounded-sm border border-amber-400/45 bg-amber-300/10 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-200">
            <Lock className="size-3.5" aria-hidden="true" />
            Private
          </span>
        ) : (
          <span className="inline-flex h-8 items-center gap-1 rounded-sm border border-bleyd-accent/45 bg-bleyd-accent/10 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
            <Globe2 className="size-3.5" aria-hidden="true" />
            Public
          </span>
        )}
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
        {canDeleteTournament ? (
          <button
            type="button"
            onClick={onOpenDeleteDialog}
            disabled={isDeletingTournament}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-red-500/45 bg-red-500/10 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-red-200 transition hover:border-red-500/75 hover:bg-red-500/18 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {isDeletingTournament ? 'Deleting…' : 'Delete'}
          </button>
        ) : null}
        {isOrganizerOwner ? (
          <button
            type="button"
            onClick={showEndBattleAction ? onEndTournament : onStartTournament}
            disabled={showEndBattleAction ? isEndingTournament : !canStartTournament || isStartingTournament}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-transparent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/88 transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {showEndBattleAction ? (
              <Trophy className="size-3.5" aria-hidden="true" />
            ) : (
              <Play className="size-3.5" aria-hidden="true" />
            )}
            {showEndBattleAction
              ? isEndingTournament
                ? 'Ending…'
                : 'End Battle'
              : isStartingTournament
                ? 'Starting…'
                : isTournamentOngoing
                  ? 'Started'
                  : 'Start'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
