import { MapPin, Trophy, User } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'

export type BladerProfileData = {
  /** Display name: first_name + last_name resolved by toRankingRow */
  fullName: string
  username: string | null
  city: string
  province: string
  points: string
  wins: number
  losses: number
  rankPosition: number | null
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: BladerProfileData | null
}

function StatCell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center gap-0.5 rounded-sm border border-white/8 bg-black/20 px-3 py-2.5">
      <span className="text-base font-semibold text-white/92">{value}</span>
      <span className="text-[10px] uppercase tracking-[0.1em] text-white/45">{label}</span>
    </div>
  )
}

export function BladerProfileModal({ open, onOpenChange, profile }: Props) {
  if (!profile) {
    return null
  }

  const location =
    profile.city && profile.province
      ? `${profile.city}, ${profile.province}`
      : profile.city || profile.province || null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm border-bleyd-accent/20 bg-[#0d0d0d] text-white"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-bleyd-accent" aria-hidden="true" />
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.1em] text-white/92">
              Blader Profile
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Identity */}
          <div className="space-y-0.5">
            <p className="text-base font-semibold text-white/95">{profile.fullName}</p>
            {profile.username ? (
              <div className="flex items-center gap-1.5">
                <User className="size-3 text-bleyd-accent/70" aria-hidden="true" />
                <p className="text-xs text-bleyd-accent/80">@{profile.username}</p>
              </div>
            ) : null}
            {location ? (
              <div className="flex items-center gap-1.5">
                <MapPin className="size-3 text-white/40" aria-hidden="true" />
                <p className="text-xs text-white/50">{location}</p>
              </div>
            ) : null}
          </div>

          {/* Rank badge */}
          {profile.rankPosition != null ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-2 text-xs font-semibold text-bleyd-accent">
                #{profile.rankPosition}
              </span>
              <span className="text-xs text-white/45">Current rank position</span>
            </div>
          ) : null}

          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-2">
            <StatCell label="Points" value={profile.points} />
            <StatCell label="Wins" value={profile.wins} />
            <StatCell label="Losses" value={profile.losses} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
