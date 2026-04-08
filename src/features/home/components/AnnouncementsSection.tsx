import { BellRing, Megaphone } from 'lucide-react'

import type { AnnouncementItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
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

  return (
    <SectionShell
      title="Announcements"
      description="Quick notices and platform updates"
      action={source === 'api' ? <Badge tone="accent">Live</Badge> : null}
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 p-2">
        {isLoading ? (
          <>
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-sm border border-white/8 bg-white/5"
              />
            ))}
          </>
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

        {!isLoading && !errorMessage ? (
          <>
            {items.slice(0, 3).map((item, index) => (
              <div
                key={item.id}
                className="rounded-sm border border-white/8 bg-black/15 px-3 py-2.5"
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-white">
                        {item.title}
                      </p>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-white/42">
                        {item.dateLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-5 text-white/62">{item.content}</p>
                  </div>
                </div>
              </div>
            ))}
          </>
        ) : null}
      </CardInset>
    </SectionShell>
  )
}
