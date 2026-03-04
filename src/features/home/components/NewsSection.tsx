import type { NewsItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { FeatureInProgressBadge } from '../../../components/ui/feature-in-progress-badge'
import { SectionShell } from './SectionShell'

type NewsSectionProps = {
  items: NewsItem[]
}

export function NewsSection({ items }: NewsSectionProps) {
  const active = items[0]

  return (
    <SectionShell
      title="News"
      description="Featured stories and announcements"
      action={<FeatureInProgressBadge />}
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 p-2">
        <div className="relative overflow-hidden rounded-sm border border-white/10 bg-black/20 p-3">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-bleyd-accent/50" />
          <div className="relative space-y-2">
            <Badge tone="accent" className="px-2 py-0 text-[9px]">
              Featured
            </Badge>
            <h3 className="font-display text-lg uppercase tracking-[0.06em] text-white">
              {active.title}
            </h3>
            <p className="text-sm leading-5 text-white/72">{active.subtitle}</p>
            <p className="text-xs uppercase tracking-[0.12em] text-bleyd-accent/90">
              {active.dateLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="outline" size="sm" disabled aria-disabled="true">
                Coming Soon
              </Button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2" aria-label="News carousel indicators">
            {items.map((item, index) => (
              <span
                key={item.id}
                className={`h-1.5 rounded-full ${
                  index === 0
                    ? 'w-6 bg-bleyd-accent'
                    : 'w-2.5 bg-white/25'
                }`}
              />
            ))}
          </div>
          <FeatureInProgressBadge label="In Progress" className="px-2 py-0 text-[9px]" />
        </div>
      </CardInset>
    </SectionShell>
  )
}
