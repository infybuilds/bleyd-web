import { BellRing, Megaphone } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { FeatureInProgressBadge } from '../../../components/ui/feature-in-progress-badge'
import { SectionShell } from './SectionShell'

const announcements = [
  {
    id: 'ann-1',
    title: 'Tournament Schedule Adjustments',
    detail: 'Weekend brackets may move to evening slots due to venue updates.',
    type: 'Update',
  },
  {
    id: 'ann-2',
    title: 'Organizer Applications Open',
    detail: 'Players can now apply for organizer access through the account flow.',
    type: 'Admin',
  },
  {
    id: 'ann-3',
    title: 'News CMS Integration Pending',
    detail: 'Feature in progress while CMS and publishing workflow are being finalized.',
    type: 'Notice',
  },
] as const

export function AnnouncementsSection() {
  return (
    <SectionShell
      title="Announcements"
      description="Quick notices and platform updates"
      action={<FeatureInProgressBadge />}
      contentClassName="pt-1"
    >
      <CardInset className="space-y-2 p-2">
        {announcements.map((item, index) => (
          <div
            key={item.id}
            className="rounded-sm border border-white/8 bg-black/15 px-3 py-2.5"
          >
            <div className="flex items-start gap-2">
              <div className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm border border-bleyd-accent/20 bg-bleyd-accent/6 text-bleyd-accent">
                {index === 0 ? (
                  <Megaphone className="size-3.5" aria-hidden="true" />
                ) : (
                  <BellRing className="size-3.5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-white">
                    {item.title}
                  </p>
                  <Badge className="px-1.5 py-0 text-[9px]">{item.type}</Badge>
                </div>
                <p className="mt-1 text-sm leading-5 text-white/62">{item.detail}</p>
              </div>
            </div>
          </div>
        ))}

        <div className="flex justify-end pt-1">
          <Button variant="outline" size="sm" disabled>
            View All
          </Button>
        </div>
      </CardInset>
    </SectionShell>
  )
}
