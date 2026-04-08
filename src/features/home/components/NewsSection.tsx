import type { NewsItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { SectionShell } from './SectionShell'

type NewsSectionProps = {
  items: NewsItem[]
  status?: 'idle' | 'loading' | 'success' | 'error'
  source?: 'mock' | 'api'
  errorMessage?: string
  onRetry?: () => void
}

export function NewsSection({
  items,
  status = 'idle',
  source = 'api',
  errorMessage,
  onRetry,
}: NewsSectionProps) {
  const isLoading = status === 'loading'
  const featured = items[0] ?? null
  const additionalItems = items.slice(1, 3)

  return (
    <SectionShell
      title="News"
      description="Featured stories and announcements"
      action={source === 'api' ? <Badge tone="accent">Live</Badge> : null}
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 p-2">
        {isLoading ? (
          <div className="space-y-2" aria-label="Loading news">
            <div className="h-36 animate-pulse rounded-sm border border-white/8 bg-white/5" />
            <div className="h-16 animate-pulse rounded-sm border border-white/8 bg-white/5" />
            <div className="h-16 animate-pulse rounded-sm border border-white/8 bg-white/5" />
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5">
            <p className="text-xs text-amber-100/90">Unable to load news: {errorMessage}</p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && !errorMessage && !featured ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No news published yet.
          </div>
        ) : null}

        {!isLoading && !errorMessage && featured ? (
          <>
            <div className="relative overflow-hidden rounded-sm border border-white/10 bg-black/20">
              {featured.imageUrl ? (
                <div className="h-28 overflow-hidden border-b border-white/8 bg-black/30">
                  <img src={featured.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                </div>
              ) : null}
              <div className="space-y-2 p-3">
                <Badge tone="accent" className="px-2 py-0 text-[9px]">
                  Featured
                </Badge>
                <h3 className="font-display text-base uppercase tracking-[0.06em] text-white">
                  {featured.title}
                </h3>
                <p className="text-sm leading-5 text-white/72">{featured.subtitle}</p>
                <p className="text-[11px] uppercase tracking-[0.12em] text-bleyd-accent/90">
                  {featured.dateLabel}
                </p>
              </div>
            </div>

            {additionalItems.length > 0 ? (
              <div className="space-y-2">
                {additionalItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-sm border border-white/8 bg-black/15 px-3 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold uppercase tracking-[0.08em] text-white">
                          {item.title}
                        </p>
                        <p className="mt-1 text-sm leading-5 text-white/62">{item.subtitle}</p>
                      </div>
                      <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-white/42">
                        {item.dateLabel}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </CardInset>
    </SectionShell>
  )
}
