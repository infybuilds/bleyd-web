import type { HomeNotificationItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'

type NotificationsPanelProps = {
  items: HomeNotificationItem[]
  isLoading: boolean
  errorMessage?: string
  onMarkRead: (id: string) => void
  onMarkAllRead: () => void
  className?: string
}

export function NotificationsPanel({
  items,
  isLoading,
  errorMessage,
  onMarkRead,
  onMarkAllRead,
  className,
}: NotificationsPanelProps) {
  return (
    <Card
      className={cn(
        'border-white/15 bg-black/85 shadow-[0_16px_40px_rgba(0,0,0,0.35)]',
        className,
      )}
    >
      <CardHeader className="flex items-center justify-between gap-3 pb-2">
        <CardTitle className="text-xs tracking-[0.18em]">Notifications</CardTitle>
        <Button variant="ghost" size="sm" onClick={onMarkAllRead} disabled={!items.length}>
          Mark All Read
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }, (_, idx) => (
              <div
                key={idx}
                className="h-14 animate-pulse rounded-lg border border-white/10 bg-white/5"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div className="rounded-lg border border-amber-400/25 bg-amber-300/5 p-3 text-xs text-amber-100">
            Unable to load notifications: {errorMessage}
          </div>
        ) : null}

        {!isLoading && !items.length ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-white/65">
            No notifications yet.
          </div>
        ) : null}

        {!isLoading &&
          items.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-white/8 bg-white/[0.03] p-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.isRead ? <Badge tone="accent">Unread</Badge> : <Badge>Read</Badge>}
                  <span className="text-[10px] uppercase tracking-[0.14em] text-white/50">
                    {item.createdAtLabel}
                  </span>
                </div>
                <p className="text-sm leading-5 text-white/85">{item.title}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">
                  {item.event}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onMarkRead(item.id)}
                disabled={item.isRead}
              >
                Read
              </Button>
            </div>
          ))}
      </CardContent>
    </Card>
  )
}
