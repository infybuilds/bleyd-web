import type { ShopItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { SectionShell } from './SectionShell'

type ShopSectionProps = {
  items: ShopItem[]
}

export function ShopSection({ items }: ShopSectionProps) {
  return (
    <SectionShell
      title="Shop"
      description="Visible placeholder module until catalog APIs are ready"
      action={<Badge tone="warning">In Progress</Badge>}
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 rounded-md border-bleyd-accent/15 bg-black/20 p-2">
        <div className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-md border border-bleyd-accent/10 bg-black/15 p-2"
            >
              <div className="aspect-square rounded-sm border border-bleyd-accent/12 bg-gradient-to-br from-bleyd-accent/8 to-black/10" />
              <div className="mt-2 space-y-1">
                <div className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-white/90">
                  {item.name}
                </div>
                <div className="text-[9px] uppercase tracking-[0.12em] text-white/50">
                  {item.priceLabel}
                </div>
              </div>
              <Button
                className="mt-2 w-full"
                variant="muted"
                size="sm"
                disabled
                title="Shop is in progress"
              >
                Add to Cart
              </Button>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-white/50">
            Visible now for layout parity. Interactions are intentionally disabled.
          </p>
          <Button variant="ghost" size="icon" disabled aria-label="Next shop items">
            ›
          </Button>
        </div>
      </CardInset>
    </SectionShell>
  )
}
