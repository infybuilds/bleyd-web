import { useId, useState } from 'react'

import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import type { TournamentStationResource } from '../types/tournamentDetail'

type TournamentStationDialogInput = {
  name: string
  live_stream_url?: string | null
  description?: string | null
  is_active?: boolean
}

type TournamentStationDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  station: TournamentStationResource | null
  onOpenChange: (open: boolean) => void
  isSubmitting: boolean
  isDeleting: boolean
  errorMessage: string | null
  onSubmit: (input: TournamentStationDialogInput) => Promise<boolean>
  onDelete: () => Promise<boolean>
}

export function TournamentStationDialog({
  open,
  mode,
  station,
  onOpenChange,
  isSubmitting,
  isDeleting,
  errorMessage,
  onSubmit,
  onDelete,
}: TournamentStationDialogProps) {
  const descriptionId = useId()
  const [stationName, setStationName] = useState(() => station?.name?.trim() ?? '')
  const [liveStreamUrl, setLiveStreamUrl] = useState(() => station?.live_stream_url?.trim() ?? '')
  const [details, setDetails] = useState(() => station?.description?.trim() ?? '')
  const [isActive, setIsActive] = useState(() => station?.is_active ?? true)
  const [localError, setLocalError] = useState<string | null>(null)

  function resetForm() {
    setStationName('')
    setLiveStreamUrl('')
    setDetails('')
    setIsActive(true)
    setLocalError(null)
  }

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting || isDeleting) {
      return
    }

    if (!nextOpen) {
      resetForm()
    }

    onOpenChange(nextOpen)
  }

  async function handleSubmit() {
    const normalizedName = stationName.trim()
    const normalizedLiveStreamUrl = liveStreamUrl.trim()
    const normalizedDetails = details.trim()

    if (!normalizedName) {
      setLocalError('Enter a station name before saving.')
      return
    }

    setLocalError(null)
    const didSucceed = await onSubmit({
      name: normalizedName,
      live_stream_url: normalizedLiveStreamUrl || null,
      description: normalizedDetails || null,
      is_active: isActive,
    })

    if (didSucceed) {
      resetForm()
    }
  }

  async function handleDelete() {
    if (mode !== 'edit') {
      return
    }

    setLocalError(null)
    const didDelete = await onDelete()

    if (didDelete) {
      resetForm()
    }
  }

  const title = mode === 'create' ? 'Create New Station' : 'Edit Station'
  const helpText =
    mode === 'create'
      ? 'Create a station for a table, stream setup, or stadium area. You can assign tournament matches to it once it appears in the grid.'
      : 'Update station details, keep the live stream link current, or remove the station if it is no longer needed.'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="border-white/12 bg-[#11161f] text-white shadow-[0_18px_80px_rgba(0,0,0,0.45)] sm:max-w-2xl"
        aria-describedby={descriptionId}
      >
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
            {title}
          </DialogTitle>
          <DialogDescription id={descriptionId} className="text-sm leading-6 text-white/68">
            {helpText}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/72">
              Name
            </span>
            <Input
              type="text"
              name="station_name"
              value={stationName}
              onChange={(event) => {
                setStationName(event.target.value)
                setLocalError(null)
              }}
              maxLength={255}
              placeholder="Center Stage"
              disabled={isSubmitting || isDeleting}
              className="border-white/14 bg-black/35 text-sm text-white placeholder:text-white/30"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/72">
              Live Stream URL
            </span>
            <Input
              type="url"
              name="station_live_stream_url"
              value={liveStreamUrl}
              onChange={(event) => {
                setLiveStreamUrl(event.target.value)
                setLocalError(null)
              }}
              maxLength={2048}
              placeholder="https://youtube.com/live/..."
              disabled={isSubmitting || isDeleting}
              className="border-white/14 bg-black/35 text-sm text-white placeholder:text-white/30"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/72">
              Private Details
            </span>
            <textarea
              name="station_description"
              value={details}
              onChange={(event) => {
                setDetails(event.target.value)
                setLocalError(null)
              }}
              rows={8}
              disabled={isSubmitting || isDeleting}
              placeholder="Private setup notes, table details, stream instructions, or organizer reminders."
              className="min-h-36 w-full rounded-lg border border-white/14 bg-black/35 px-3 py-2 text-sm leading-6 text-white placeholder:text-white/28 focus:border-bleyd-accent/55 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/40 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </label>

          <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              disabled={isSubmitting || isDeleting}
              className="size-4 rounded border-white/25 bg-black/40 text-bleyd-accent focus:ring-bleyd-accent/60"
            />
            <span className="text-sm text-white/82">Station is active and available for assignments.</span>
          </label>

          {localError ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {localError}
            </p>
          ) : null}
          {errorMessage ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full justify-start sm:w-auto">
            {mode === 'edit' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void handleDelete()
                }}
                disabled={isSubmitting || isDeleting}
                className="rounded-md border border-[#ef4444]/35 bg-[#ef4444]/10 px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ff8b8b] hover:border-[#ef4444]/60 hover:bg-[#ef4444]/18 hover:text-white"
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </Button>
            ) : null}
          </div>

          <div className="flex w-full justify-end gap-2 sm:w-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting || isDeleting}
              className="rounded-md border border-white/15 bg-black/20 px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                void handleSubmit()
              }}
              disabled={isSubmitting || isDeleting}
              className="rounded-md px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
            >
              {isSubmitting ? (mode === 'create' ? 'Creating…' : 'Saving…') : mode === 'create' ? 'Create' : 'Save'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
