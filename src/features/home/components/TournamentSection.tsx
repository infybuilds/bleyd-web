import { Link } from 'react-router-dom'

import type { TournamentListItem } from '../types/homepage'

import { Button } from '../../../components/ui/button'
import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import { FeatureInProgressBadge } from '../../../components/ui/feature-in-progress-badge'
import { routePaths } from '../../../routes/route-paths'
import { TournamentBanner } from '../../tournaments/components/TournamentBanner'
import { SectionShell } from './SectionShell'

type TournamentSectionProps = {
  items: TournamentListItem[]
  status?: 'idle' | 'loading' | 'success' | 'error'
  source?: 'mock' | 'api'
  errorMessage?: string
  onRetry?: () => void
}

export function TournamentSection({
  items,
  status = 'idle',
  source = 'mock',
  errorMessage,
  onRetry,
}: TournamentSectionProps) {
  const isLoading = status === 'loading'

  return (
    <SectionShell
      title="Tournaments"
      description="Upcoming and active public tournaments"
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
      <CardInset className="space-y-2 p-2">
        <div className="hidden grid-cols-[1.8fr_1fr_1fr_0.9fr_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
          <span>Title</span>
          <span>City</span>
          <span>Start</span>
          <span>Organizer</span>
          <span className="text-right">Action</span>
        </div>
        {isLoading ? (
          <div className="space-y-2" aria-label="Loading tournaments">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="h-14 animate-pulse rounded-sm border border-white/8 bg-white/5"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/20 bg-amber-200/5 px-3 py-2.5">
            <p className="text-xs text-amber-100/90">
              Unable to load tournament feed: {errorMessage}
            </p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && items.length === 0 ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No tournaments available yet.
          </div>
        ) : null}

        {!isLoading && items.length > 0 ? (
          <div className="space-y-2">
            {items.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="grid gap-2.5 rounded-sm border border-white/8 bg-black/15 px-3 py-2.5 md:grid-cols-[1.8fr_1fr_1fr_0.9fr_auto] md:items-center"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="hidden h-14 w-24 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-black/25 md:block">
                      <TournamentBanner
                        url={item.bannerUrl}
                        alt=""
                        imgClassName="h-full w-full object-cover"
                        loading="lazy"
                        placeholder={
                          <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-[0.08em] text-white/45">
                            No Banner
                          </div>
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm uppercase tracking-[0.06em] text-white">
                        {item.title}
                      </div>
                      <div className="mt-1 text-[11px] uppercase tracking-[0.1em] text-bleyd-accent/80">
                        {item.formatLabel ?? 'TBA'} • {item.timeLabel ?? 'TBA'}
                      </div>
                      <div className="mt-1 text-xs uppercase tracking-[0.1em] text-white/50 md:hidden">
                        {item.city} • {item.dateLabel} • {item.organizer}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="hidden text-sm text-white/72 md:block">{item.city}</div>
                <div className="hidden text-sm text-white/72 md:block">
                  {item.dateLabel} • {item.timeLabel ?? 'TBA'}
                </div>
                <div className="hidden text-sm text-white/72 md:block">{item.organizer}</div>
                <div className="flex justify-start md:justify-end">
                  <Link
                    to={routePaths.tournamentDetail(item.id)}
                    className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-black/15 px-3 text-xs font-semibold text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                  >
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </CardInset>
    </SectionShell>
  )
}
