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

type TournamentStationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  isSubmitting: boolean
  errorMessage: string | null
  onSubmit: (input: { name: string; is_active?: boolean }) => Promise<boolean>
}

export function TournamentStationDialog({
  open,
  onOpenChange,
  isSubmitting,
  errorMessage,
  onSubmit,
}: TournamentStationDialogProps) {
  const descriptionId = useId()
  const [stationName, setStationName] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  function resetForm() {
    setStationName('')
    setLocalError(null)
  }

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting) {
      return
    }

    if (!nextOpen) {
      resetForm()
    }

    onOpenChange(nextOpen)
  }

  async function handleSubmit() {
    const normalizedName = stationName.trim()

    if (!normalizedName) {
      setLocalError('Enter a station name before saving.')
      return
    }

    setLocalError(null)
    const didSucceed = await onSubmit({ name: normalizedName })

    if (didSucceed) {
      resetForm()
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="border-white/12 bg-[#0e1117] text-white sm:max-w-md"
        aria-describedby={descriptionId}
      >
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
            Create Station
          </DialogTitle>
          <DialogDescription id={descriptionId} className="text-sm leading-6 text-white/68">
            Add a new station for this tournament. You can start assigning pending matches to it
            as soon as it appears in the stations grid.
          </DialogDescription>
        </DialogHeader>

        <label className="block space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/72">
            Station Name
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
            placeholder="Station 1"
            disabled={isSubmitting}
            className="border-white/14 bg-black/35 text-sm text-white placeholder:text-white/30"
          />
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

        <DialogFooter>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
            className="rounded-sm border border-white/15 bg-black/20 px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => {
              void handleSubmit()
            }}
            disabled={isSubmitting}
            className="rounded-sm px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
          >
            {isSubmitting ? 'Saving…' : 'Save Station'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
