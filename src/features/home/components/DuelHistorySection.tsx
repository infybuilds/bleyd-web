import { Swords } from 'lucide-react'

import type { DuelHistoryItem } from '../services/homepageService'
import { formatTimeAgo } from '../services/homepageService'

import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'
import { SectionShell } from './SectionShell'

type DuelHistoryProps = {
  items: DuelHistoryItem[]
  status: 'idle' | 'loading' | 'success' | 'error'
  errorMessage?: string | null
  onRetry?: () => void
}

const resultLabels: Record<DuelHistoryItem['result'], string> = {
  win: 'Win',
  loss: 'Loss',
  pending: 'Pending',
  cancelled: 'Cancelled',
  declined: 'Declined',
  invalid: 'Invalid',
  reported: 'Reported',
}

const resultDotClasses: Record<DuelHistoryItem['result'], string> = {
  win: 'bg-emerald-400',
  loss: 'bg-red-400',
  pending: 'bg-white/40',
  cancelled: 'bg-white/40',
  declined: 'bg-white/40',
  invalid: 'bg-white/40',
  reported: 'bg-amber-400',
}

const resultBadgeClasses: Record<DuelHistoryItem['result'], string> = {
  win: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
  loss: 'border-red-400/35 bg-red-400/10 text-red-300',
  pending: 'border-white/15 bg-white/5 text-white/70',
  cancelled: 'border-white/15 bg-white/5 text-white/70',
  declined: 'border-white/15 bg-white/5 text-white/70',
  invalid: 'border-white/15 bg-white/5 text-white/70',
  reported: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
}

function formatPointsDelta(delta: number | null): { label: string; className: string } | null {
  if (delta == null || delta === 0) {
    return null
  }

  if (delta > 0) {
    return { label: `+${delta}`, className: 'text-emerald-400' }
  }

  return { label: String(delta), className: 'text-red-400' }
}

function formatDurationLabel(durationSeconds?: number | null) {
  if (durationSeconds == null || durationSeconds < 0) {
    return '—'
  }

  if (durationSeconds < 60) {
    return `${durationSeconds}s`
  }

  const hours = Math.floor(durationSeconds / 3600)
  const minutes = Math.floor((durationSeconds % 3600) / 60)
  const seconds = durationSeconds % 60

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`
  }

  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

function DuelResultBadge({ result }: { result: DuelHistoryItem['result'] }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-7 items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]',
        resultBadgeClasses[result],
      )}
    >
      <span
        className={cn('inline-block size-1.5 shrink-0 rounded-full', resultDotClasses[result])}
        aria-hidden="true"
      />
      <span>{resultLabels[result]}</span>
    </span>
  )
}

export function DuelHistorySection({
  items,
  status,
  errorMessage,
  onRetry,
}: DuelHistoryProps) {
  const isLoading = status === 'loading'

  return (
    <SectionShell
      title="Duel History"
      description="Your recent duel results"
      action={
        <div className="inline-flex size-6 items-center justify-center rounded-sm border border-bleyd-accent/20 bg-bleyd-accent/6 text-bleyd-accent">
          <Swords className="size-3.5" aria-hidden="true" />
        </div>
      }
      contentClassName="pt-1"
    >
      <CardInset className="space-y-3 p-2 sm:p-3">
        {isLoading ? (
          <div className="space-y-2" aria-label="Loading duel history" aria-live="polite" role="status">
            {Array.from({ length: 4 }, (_, idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse rounded-md border border-white/10 bg-white/5 sm:h-16"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-400/20 bg-amber-200/5 px-3 py-3"
            aria-live="polite"
          >
            <p className="text-xs text-amber-100/90">
              Unable to load duel history: {errorMessage}
            </p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && !errorMessage && items.length === 0 ? (
          <div
            className="rounded-md border border-white/10 bg-white/5 px-3 py-6 text-center text-sm text-white/65"
            aria-live="polite"
          >
            No duels yet.
          </div>
        ) : null}

        {!isLoading && items.length > 0 ? (
          <>
            <div className="space-y-2 md:hidden">
              {items.map((item) => {
                const pointsDelta = formatPointsDelta(item.points_delta)
                const durationLabel = formatDurationLabel(item.duration_seconds)
                const opponentName = item.opponent?.blader_name ?? 'Unknown'
                const timeValue = item.occurred_at ?? item.created_at
                const timeLabel = formatTimeAgo(timeValue)

                return (
                  <article
                    key={item.id}
                    className="rounded-md border border-white/8 bg-black/20 p-3 transition-colors hover:border-bleyd-accent/25 hover:bg-white/[0.03]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-2">
                        <DuelResultBadge result={item.result} />
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                            Opponent
                          </p>
                          <p className="break-words font-display text-base uppercase tracking-[0.04em] text-white">
                            {opponentName}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 space-y-2 text-right">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                            Pts
                          </p>
                          <p className={cn('text-base font-semibold tabular-nums', pointsDelta?.className ?? 'text-white/35')}>
                            {pointsDelta?.label ?? '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                            Duration
                          </p>
                          <p className="text-xs tabular-nums text-white/65">
                            {durationLabel}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                            When
                          </p>
                          <time dateTime={timeValue ?? undefined} className="text-xs tabular-nums text-white/55">
                            {timeLabel}
                          </time>
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="hidden overflow-hidden rounded-md border border-white/8 bg-black/15 md:block">
              <table className="w-full table-fixed border-collapse">
                <colgroup>
                  <col className="w-[11rem]" />
                  <col />
                  <col className="w-[7rem]" />
                  <col className="w-[6.5rem]" />
                  <col className="w-[6.5rem]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-white/8 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/80">
                    <th scope="col" className="px-4 py-3 text-left">Result</th>
                    <th scope="col" className="px-4 py-3 text-left">Opponent</th>
                    <th scope="col" className="px-4 py-3 text-right">Duration</th>
                    <th scope="col" className="px-4 py-3 text-right">Pts</th>
                    <th scope="col" className="px-4 py-3 text-right">When</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const pointsDelta = formatPointsDelta(item.points_delta)
                    const durationLabel = formatDurationLabel(item.duration_seconds)
                    const opponentName = item.opponent?.blader_name ?? 'Unknown'
                    const timeValue = item.occurred_at ?? item.created_at
                    const timeLabel = formatTimeAgo(timeValue)

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-white/8 transition-colors last:border-b-0 hover:bg-white/[0.03]"
                      >
                        <td className="px-4 py-3 align-middle">
                          <DuelResultBadge result={item.result} />
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <div className="min-w-0 truncate font-display text-sm uppercase tracking-[0.04em] text-white">
                            {opponentName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right align-middle">
                          <span className="text-xs tabular-nums text-white/65">
                            {durationLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right align-middle">
                          <span className={cn('text-sm font-semibold tabular-nums', pointsDelta?.className ?? 'text-white/35')}>
                            {pointsDelta?.label ?? '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right align-middle">
                          <time dateTime={timeValue ?? undefined} className="text-xs tabular-nums text-white/55">
                            {timeLabel}
                          </time>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </CardInset>
    </SectionShell>
  )
}
