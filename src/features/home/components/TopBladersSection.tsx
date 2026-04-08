import type { TopBlader } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { FeatureInProgressBadge } from '../../../components/ui/feature-in-progress-badge'
import { SectionShell } from './SectionShell'

type TopBladersSectionProps = {
  items: TopBlader[]
  status?: 'idle' | 'loading' | 'success' | 'error'
  source?: 'mock' | 'api'
  errorMessage?: string
  onRetry?: () => void
  onSelectBlader?: (item: TopBlader) => void
}

export function TopBladersSection({
  items,
  status = 'idle',
  source = 'mock',
  errorMessage,
  onRetry,
  onSelectBlader,
}: TopBladersSectionProps) {
  const isLoading = status === 'loading'
  const isDeferred = status === 'idle'
  const canSelectBlader = typeof onSelectBlader === 'function'

  function formatRankLabel(rank: number) {
    if (rank === 1) return '1st'
    if (rank === 2) return '2nd'
    if (rank === 3) return '3rd'
    return `${rank}th`
  }

  return (
    <SectionShell
      title="Top Bladers"
      description="Featured leaderboard snapshot"
      className="self-start"
      action={
        source === 'api' ? (
          <Badge tone="accent">Live</Badge>
        ) : (
          <FeatureInProgressBadge />
        )
      }
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 p-2.5">
        {errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2">
            <p className="text-xs text-amber-100/90">
              Unable to load rankings: {errorMessage}
            </p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {isDeferred ? (
          <div className="rounded-sm border border-white/8 bg-black/15 px-3 py-4 text-center text-sm text-white/60">
            Rankings load when this panel enters view.
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, idx) => (
              <div
                key={idx}
                className="h-14 animate-pulse rounded-sm border border-white/10 bg-white/5"
              />
            ))}
          </div>
        ) : null}

        {!isDeferred && !isLoading && items.length === 0 ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No ranking entries available.
          </div>
        ) : null}

        {!isLoading && items.length > 0 ? (
          <div className="overflow-hidden rounded-sm border border-white/8 bg-black/15">
            <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_5rem] items-center gap-2.5 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent/80">
              <span className="text-center">Rank</span>
              <span>Blader</span>
              <span className="text-right">Pts</span>
            </div>
            {items.map((item, index) => {
              const pointsToneClass = index < 3 ? 'text-bleyd-accent' : 'text-white/85'
              const rowClasses = [
                'grid grid-cols-[3.5rem_minmax(0,1fr)_5rem] items-center gap-2.5 px-3 py-3',
                '[&:not(:last-child)]:border-b [&:not(:last-child)]:border-white/8',
              ]

              if (index < 3) {
                rowClasses.push('bg-bleyd-accent/[0.03]')
              }

              if (canSelectBlader) {
                rowClasses.push(
                  'w-full text-left transition hover:bg-white/6 hover:text-white',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-bleyd-accent/55',
                )
              }

              const rowContent = (
                <>
                  <div className="text-center">
                    <div className="font-display text-sm uppercase tracking-[0.04em] text-bleyd-accent">
                      {formatRankLabel(item.rank)}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="truncate font-display text-sm uppercase tracking-[0.06em] text-white">
                      {item.name}
                    </div>
                    <div className="truncate text-[11px] uppercase tracking-[0.08em] text-white/50">
                      {item.city}
                    </div>
                  </div>

                  <div className="text-right">
                    <div
                      className={`whitespace-nowrap text-sm font-semibold uppercase tracking-[0.06em] ${pointsToneClass}`}
                    >
                      {item.points}
                    </div>
                  </div>
                </>
              )

              if (!canSelectBlader) {
                return (
                  <div key={item.id} className={rowClasses.join(' ')}>
                    {rowContent}
                  </div>
                )
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectBlader(item)}
                  className={rowClasses.join(' ')}
                  aria-label={`Open ${item.name} stats`}
                >
                  {rowContent}
                </button>
              )
            })}
          </div>
        ) : null}
      </CardInset>
    </SectionShell>
  )
}
