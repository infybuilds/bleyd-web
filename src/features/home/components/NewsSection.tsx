import { useState } from 'react'

import type { NewsItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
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
  const [selected, setSelected] = useState<NewsItem | null>(null)

  return (
    <SectionShell
      title="News"
      description="Featured stories and announcements"
      action={source === 'api' ? <Badge tone="accent">Live</Badge> : null}
      contentClassName="pt-1"
    >
      <CardInset className="overflow-x-hidden p-2">
        {isLoading ? (
          <div className="flex gap-3 overflow-hidden" aria-label="Loading news">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-[160px] w-[220px] shrink-0 animate-pulse rounded-sm border border-white/8 bg-white/5"
              />
            ))}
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

        {!isLoading && !errorMessage && items.length === 0 ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No news published yet.
          </div>
        ) : null}

        {!isLoading && !errorMessage && items.length > 0 ? (
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [touch-action:pan-x]">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="w-[220px] shrink-0 snap-start overflow-hidden rounded-sm border border-white/10 bg-black/20 text-left transition hover:border-white/22 hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
              >
                {item.imageUrl ? (
                  <div className="h-24 overflow-hidden border-b border-white/8 bg-black/30">
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ) : null}
                <div className="space-y-1.5 p-3">
                  <p className="line-clamp-2 text-xs font-semibold uppercase tracking-[0.08em] text-white">
                    {item.title}
                  </p>
                  <p className="line-clamp-2 text-xs leading-5 text-white/62">{item.subtitle}</p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
                    {item.dateLabel}
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </CardInset>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent
          className="border-white/12 bg-[#0e1117] text-white sm:max-w-lg"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {selected?.title}
            </DialogTitle>
          </DialogHeader>
          {selected?.imageUrl ? (
            <div className="-mx-6 -mt-2 overflow-hidden border-y border-white/10">
              <img
                src={selected.imageUrl}
                alt=""
                className="max-h-48 w-full object-cover"
                loading="lazy"
              />
            </div>
          ) : null}
          <p className="text-sm leading-6 text-white/80">{selected?.subtitle}</p>
          <p className="text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
            {selected?.dateLabel}
          </p>
        </DialogContent>
      </Dialog>
    </SectionShell>
  )
}
