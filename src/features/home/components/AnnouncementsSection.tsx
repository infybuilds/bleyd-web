import { useState } from 'react'
import { BellRing, Megaphone } from 'lucide-react'

import type { AnnouncementItem } from '../types/homepage'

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

type AnnouncementsSectionProps = {
  items: AnnouncementItem[]
  status?: 'idle' | 'loading' | 'success' | 'error'
  source?: 'mock' | 'api'
  errorMessage?: string
  onRetry?: () => void
}

export function AnnouncementsSection({
  items,
  status = 'idle',
  source = 'api',
  errorMessage,
  onRetry,
}: AnnouncementsSectionProps) {
  const isLoading = status === 'loading'
  const [selected, setSelected] = useState<AnnouncementItem | null>(null)

  return (
    <SectionShell
      title="Announcements"
      description="Quick notices and platform updates"
      action={source === 'api' ? <Badge tone="accent">Live</Badge> : null}
      contentClassName="pt-1"
    >
      <CardInset className="overflow-x-hidden p-2">
        {isLoading ? (
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-[120px] w-[220px] shrink-0 animate-pulse rounded-sm border border-white/8 bg-white/5"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5">
            <p className="text-xs text-amber-100/90">
              Unable to load announcements: {errorMessage}
            </p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && !errorMessage && items.length === 0 ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No announcements published yet.
          </div>
        ) : null}

        {!isLoading && !errorMessage && items.length > 0 ? (
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [touch-action:pan-x]">
            {items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className="w-[220px] shrink-0 snap-start rounded-sm border border-white/8 bg-black/15 p-3 text-left transition hover:border-white/20 hover:bg-black/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm border border-bleyd-accent/20 bg-bleyd-accent/6 text-bleyd-accent">
                    {index === 0 ? (
                      <Megaphone className="size-3.5" aria-hidden="true" />
                    ) : (
                      <BellRing className="size-3.5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold uppercase tracking-[0.08em] text-white">
                      {item.title}
                    </p>
                    <p className="mt-1 line-clamp-3 text-xs leading-5 text-white/62">
                      {item.content}
                    </p>
                    <span className="mt-1.5 block text-[10px] uppercase tracking-[0.12em] text-white/42">
                      {item.dateLabel}
                    </span>
                  </div>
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
          <p className="text-sm leading-6 text-white/80">{selected?.content}</p>
          <p className="text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
            {selected?.dateLabel}
          </p>
        </DialogContent>
      </Dialog>
    </SectionShell>
  )
}
