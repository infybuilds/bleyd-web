import { useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'

type AddGuestBladerDialogProps = {
  open: boolean
  isSubmitting: boolean
  errorMessage: string | null
  categoryLabel?: string | null
  onOpenChange: (open: boolean) => void
  onSubmit: (bladerName: string) => Promise<boolean>
}

export function AddGuestBladerDialog({
  open,
  isSubmitting,
  errorMessage,
  categoryLabel,
  onOpenChange,
  onSubmit,
}: AddGuestBladerDialogProps) {
  const [bladerName, setBladerName] = useState('')
  const normalizedName = bladerName.trim()

  function handleOpenChange(nextOpen: boolean) {
    if (isSubmitting) {
      return
    }

    if (!nextOpen) {
      setBladerName('')
    }

    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (normalizedName.length < 2 || isSubmitting) {
      return
    }

    const succeeded = await onSubmit(normalizedName)
    if (succeeded) {
      setBladerName('')
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserPlus className="size-4 text-bleyd-accent" aria-hidden="true" />
            Add guest blader
          </DialogTitle>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <p className="text-sm leading-relaxed text-white/65">
            Guest bladers can compete without a Bleyd account. They cannot sign in, receive BZ
            payments or refunds, or earn account ranking points.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="guest-blader-name" className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
              Blader name
            </label>
            <Input
              id="guest-blader-name"
              autoFocus
              maxLength={255}
              value={bladerName}
              onChange={(event) => setBladerName(event.target.value)}
              placeholder="Enter guest blader name"
              aria-invalid={Boolean(errorMessage)}
              aria-describedby={errorMessage ? 'guest-blader-error' : 'guest-blader-help'}
              className="border-white/15 bg-black/25 text-white placeholder:text-white/35"
            />
            <div className="flex items-start justify-between gap-3 text-[11px]">
              <span id="guest-blader-help" className="text-white/45">
                {categoryLabel ? `Category: ${categoryLabel}` : 'This name is local to this tournament.'}
              </span>
              <span className="shrink-0 text-white/35">{bladerName.length}/255</span>
            </div>
            {errorMessage ? (
              <p id="guest-blader-error" className="text-xs text-[#f2b36f]" aria-live="polite">
                {errorMessage}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
              className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={normalizedName.length < 2 || isSubmitting}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/85 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <UserPlus className="size-3.5" aria-hidden="true" />
              {isSubmitting ? 'Adding…' : 'Add guest'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
