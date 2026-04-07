import { AlertTriangle, Ban } from 'lucide-react'

import { Button } from '../../../components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/dialog'
import {
  adminRestrictionDurationOptions,
  type AdminRestrictionDuration,
  type PlayerItem,
} from '../services/adminService'

type AdminPlayerRestrictionDialogProps = {
  open: boolean
  player: PlayerItem | null
  reason: string
  duration: AdminRestrictionDuration
  errorMessage: string | null
  isSubmitting: boolean
  onOpenChange: (open: boolean) => void
  onReasonChange: (value: string) => void
  onDurationChange: (value: AdminRestrictionDuration) => void
  onSubmit: () => void
}

export function AdminPlayerRestrictionDialog({
  open,
  player,
  reason,
  duration,
  errorMessage,
  isSubmitting,
  onOpenChange,
  onReasonChange,
  onDurationChange,
  onSubmit,
}: AdminPlayerRestrictionDialogProps) {
  const selectedDuration =
    adminRestrictionDurationOptions.find((option) => option.value === duration) ??
    adminRestrictionDurationOptions[0]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              Restrict Account
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-white/75">
            Restrict{' '}
            <span className="font-semibold text-white">
              {player?.user?.blader_name ?? `Player #${player?.id}`}
            </span>
            . Temporary restrictions expire automatically. Permanent restrictions remain active until an admin lifts them.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="admin-restriction-duration" className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/50">
              Duration
            </label>
            <select
              id="admin-restriction-duration"
              name="duration"
              value={duration}
              onChange={(event) => onDurationChange(event.target.value as AdminRestrictionDuration)}
              className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-amber-400/50 focus:outline-none focus:ring-1 focus:ring-amber-400/50"
            >
              {adminRestrictionDurationOptions.map((option) => (
                <option key={option.value} value={option.value} className="bg-[#0e1117] text-white">
                  {option.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-white/50">{selectedDuration.description}</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-restriction-reason" className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/50">
              Reason (optional)
            </label>
            <input
              id="admin-restriction-reason"
              name="reason"
              type="text"
              autoComplete="off"
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              placeholder="e.g. Violation of community rules…"
              className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-amber-400/50 focus:outline-none focus:ring-1 focus:ring-amber-400/50"
            />
          </div>

          {errorMessage ? <p className="text-xs text-[#f2b36f]" aria-live="polite">{errorMessage}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="border-red-500/60 bg-red-500/80 text-white hover:bg-red-500 disabled:bg-red-500/35"
          >
            <Ban className="size-3.5" aria-hidden="true" />
            {isSubmitting ? 'Applying…' : 'Apply Restriction'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
