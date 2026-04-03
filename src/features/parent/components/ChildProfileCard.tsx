import { CalendarDays, MapPin, Pencil, ShieldPlus, Trash2 } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import type { ManagedChildProfile } from '../types/parent'

type ChildProfileCardProps = {
  child: ManagedChildProfile
  onEdit: (child: ManagedChildProfile) => void
  onRemove: (child: ManagedChildProfile) => void
}

const genderLabels: Record<ManagedChildProfile['gender'], string> = {
  male: 'Male',
  female: 'Female',
  do_not_specify: 'Prefer not to say',
}

function formatBirthday(value: string): string {
  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed)
}

export function ChildProfileCard({ child, onEdit, onRemove }: ChildProfileCardProps) {
  const initials = child.blader_name.slice(0, 2).toUpperCase()
  const fullName = `${child.first_name} ${child.last_name}`.trim()
  const locationLabel = [child.address?.city, child.address?.province].filter(Boolean).join(', ')

  return (
    <CardInset className="flex h-full flex-col gap-4 border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(100,198,194,0.12),transparent_48%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-bleyd-accent/25 bg-bleyd-accent/10 text-sm font-semibold uppercase tracking-[0.16em] text-bleyd-accent">
            {initials || 'CP'}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="truncate font-display text-base uppercase tracking-[0.12em] text-white">
              {child.blader_name}
            </p>
            <p className="truncate text-sm text-white/62">{fullName}</p>
          </div>
        </div>
        <Badge tone="accent">Child</Badge>
      </div>

      <div className="grid gap-3 text-sm text-white/75 sm:grid-cols-3">
        <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Gender</p>
          <p className="mt-1">{genderLabels[child.gender]}</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Birthday</p>
          <p className="mt-1 inline-flex items-center gap-2">
            <CalendarDays className="size-4 text-bleyd-accent/70" aria-hidden="true" />
            {formatBirthday(child.birthday)}
          </p>
        </div>
        <div className="rounded-xl border border-white/8 bg-black/20 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Location</p>
          <p className="mt-1 inline-flex items-center gap-2">
            <MapPin className="size-4 text-bleyd-accent/70" aria-hidden="true" />
            {locationLabel || 'Not set'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/8 bg-black/15 px-3 py-2.5 text-sm text-white/65">
        <p className="inline-flex items-center gap-2">
          <ShieldPlus className="size-4 text-bleyd-accent/70" aria-hidden="true" />
          Managed under your parent account
        </p>
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <Button variant="outline" size="sm" className="min-w-28" onClick={() => onEdit(child)}>
          <Pencil className="size-3.5" aria-hidden="true" />
          Edit
        </Button>
        <Button
          variant="muted"
          size="sm"
          className="min-w-28 border-red-300/15 bg-red-400/8 text-red-100 hover:bg-red-400/14"
          onClick={() => onRemove(child)}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          Remove
        </Button>
      </div>
    </CardInset>
  )
}
