import {
  Activity,
  CircleDollarSign,
  GitBranch,
  MapPin,
  ShieldCheck,
  Trophy,
  UserPlus,
} from 'lucide-react'
import type { ComponentType } from 'react'

import { Button } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { cn } from '../../../utils/cn'
import type {
  TournamentActivityCategory,
  TournamentActivityLogResource,
} from '../types/tournamentDetail'

type TournamentLogsTabProps = {
  logs: TournamentActivityLogResource[]
  category: TournamentActivityCategory
  isLoading: boolean
  isLoadingMore: boolean
  hasMore: boolean
  errorMessage: string | null
  onCategoryChange: (category: TournamentActivityCategory) => void
  onRetry: () => void
  onLoadMore: () => void
}

const categoryOptions: Array<{ id: TournamentActivityCategory; label: string }> = [
  { id: 'all', label: 'All activity' },
  { id: 'registration', label: 'Registration' },
  { id: 'fee', label: 'Fees' },
  { id: 'bracket', label: 'Bracket' },
  { id: 'match', label: 'Matches' },
  { id: 'station', label: 'Stations' },
  { id: 'tournament', label: 'Organizer' },
]

const categoryPresentation: Record<
  Exclude<TournamentActivityCategory, 'all'>,
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  tournament: { label: 'Organizer', icon: ShieldCheck },
  registration: { label: 'Registration', icon: UserPlus },
  fee: { label: 'Fee', icon: CircleDollarSign },
  bracket: { label: 'Bracket', icon: GitBranch },
  match: { label: 'Match', icon: Trophy },
  station: { label: 'Station', icon: MapPin },
}

export function TournamentLogsTab({
  logs,
  category,
  isLoading,
  isLoadingMore,
  hasMore,
  errorMessage,
  onCategoryChange,
  onRetry,
  onLoadMore,
}: TournamentLogsTabProps) {
  return (
    <section aria-label="Tournament activity log" className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter tournament logs">
        {categoryOptions.map((option) => (
          <Button
            key={option.id}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={category === option.id}
            onClick={() => onCategoryChange(option.id)}
            className={cn(
              'shrink-0 border-white/10 bg-black/25 text-white/70 hover:bg-white/10 hover:text-white',
              category === option.id && 'border-bleyd-accent/50 bg-bleyd-accent/15 text-white',
            )}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {isLoading ? <TournamentLogSkeleton /> : null}

      {!isLoading && errorMessage ? (
        <div
          role="alert"
          className="rounded-md border border-[#f2b36f]/35 bg-[#f2b36f]/5 px-4 py-6 text-center"
        >
          <p className="text-sm text-[#f2b36f]">{errorMessage}</p>
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}

      {!isLoading && !errorMessage && logs.length === 0 ? (
        <div className="rounded-md border border-dashed border-white/10 bg-black/20 px-5 py-10 text-center">
          <Activity className="mx-auto size-7 text-white/35" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-white/75">No activity recorded yet</p>
          <p className="mt-1 text-xs text-white/45">
            Tournament actions in this category will appear here.
          </p>
        </div>
      ) : null}

      {!isLoading && !errorMessage && logs.length > 0 ? (
        <>
          <ol className="relative space-y-0 before:absolute before:bottom-5 before:left-[17px] before:top-5 before:w-px before:bg-white/10">
            {logs.map((log) => (
              <TournamentLogEntry key={log.id} log={log} />
            ))}
          </ol>
          {hasMore ? (
            <div className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingMore}
                onClick={onLoadMore}
              >
                {isLoadingMore ? 'Loading more…' : 'Load older activity'}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

function TournamentLogEntry({ log }: { log: TournamentActivityLogResource }) {
  const presentation = categoryPresentation[log.category] ?? {
    label: 'Activity',
    icon: Activity,
  }
  const Icon = presentation.icon
  const timestamp = formatTimestamp(log.created_at)

  return (
    <li className="relative grid grid-cols-[36px_minmax(0,1fr)] gap-3 py-3 first:pt-1">
      <span className="relative z-10 flex size-9 items-center justify-center rounded-full border border-bleyd-accent/30 bg-[#071312] text-bleyd-accent">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <article className="min-w-0 rounded-md border border-white/10 bg-black/25 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
            {presentation.label}
          </span>
          {log.created_at ? (
            <time dateTime={log.created_at} title={timestamp.full} className="text-xs text-white/40">
              {timestamp.relative}
            </time>
          ) : null}
        </div>
        <p className="mt-2 text-sm leading-6 text-white/85">{log.description}</p>
        <p className="mt-1 text-xs text-white/45">
          by <span className="text-white/65">{log.actor.name}</span>
          {log.actor.role ? ` · ${formatLabel(log.actor.role)}` : ''}
        </p>
      </article>
    </li>
  )
}

function TournamentLogSkeleton() {
  return (
    <div aria-label="Loading tournament logs" className="space-y-3" aria-busy="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3">
          <Skeleton className="size-9 rounded-full bg-white/10" />
          <div className="rounded-md border border-white/10 bg-black/20 p-4">
            <Skeleton className="h-3 w-24 bg-white/10" />
            <Skeleton className="mt-3 h-4 w-4/5 bg-white/10" />
            <Skeleton className="mt-2 h-3 w-36 bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  )
}

function formatTimestamp(value?: string | null) {
  const fallback = { relative: 'Unknown time', full: 'Unknown time' }
  if (!value) {
    return fallback
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  const elapsedSeconds = Math.round((date.getTime() - Date.now()) / 1000)
  const absoluteSeconds = Math.abs(elapsedSeconds)
  const relativeFormatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  let relative: string

  if (absoluteSeconds < 60) {
    relative = relativeFormatter.format(elapsedSeconds, 'second')
  } else if (absoluteSeconds < 3600) {
    relative = relativeFormatter.format(Math.round(elapsedSeconds / 60), 'minute')
  } else if (absoluteSeconds < 86400) {
    relative = relativeFormatter.format(Math.round(elapsedSeconds / 3600), 'hour')
  } else {
    relative = relativeFormatter.format(Math.round(elapsedSeconds / 86400), 'day')
  }

  return {
    relative,
    full: new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date),
  }
}

function formatLabel(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}
