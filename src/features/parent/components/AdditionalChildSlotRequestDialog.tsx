import { useEffect, useState, type FormEvent } from 'react'
import { FileBadge2, Loader2 } from 'lucide-react'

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
import { ChildProfileApiError } from '../services/parentService'

type AdditionalChildSlotRequestDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: { idFrontImage: File; idBackImage?: File | null }) => Promise<void>
}

function firstError(errors: Record<string, string[]>, field: string) {
  const value = errors[field]
  if (!value || value.length === 0) {
    return null
  }

  return value[0]
}

export function AdditionalChildSlotRequestDialog({
  open,
  onOpenChange,
  onSubmit,
}: AdditionalChildSlotRequestDialogProps) {
  const [frontImage, setFrontImage] = useState<File | null>(null)
  const [backImage, setBackImage] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  useEffect(() => {
    if (!open) {
      setFrontImage(null)
      setBackImage(null)
      setIsSubmitting(false)
      setErrorMessage(null)
      setFieldErrors({})
    }
  }, [open])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && !isSubmitting && (frontImage || backImage)) {
      const shouldDiscard = window.confirm('Discard the uploaded proof files?')
      if (!shouldDiscard) {
        return
      }
    }

    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!(frontImage instanceof File) || isSubmitting) {
      setFieldErrors({
        ...(frontImage ? {} : { id_front_image: ['Primary proof image is required.'] }),
      })
      setErrorMessage('Upload a primary proof image before submitting.')
      return
    }

    setIsSubmitting(true)
    setErrorMessage(null)
    setFieldErrors({})

    try {
      await onSubmit({
        idFrontImage: frontImage,
        idBackImage: backImage,
      })
      onOpenChange(false)
    } catch (error) {
      if (error instanceof ChildProfileApiError) {
        setFieldErrors(error.fieldErrors)
        setErrorMessage(error.message)
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to submit the slot request.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[min(92vh,44rem)] overflow-y-auto border-white/12 bg-[#0a0d10] text-white [overscroll-behavior:contain] sm:max-w-lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-display text-base uppercase tracking-[0.16em] text-white">
              Request Additional Slot
            </DialogTitle>
            <DialogDescription className="text-sm text-white/65">
              Upload proof of child relationship or participation context so the extra child-profile slot can be reviewed.
            </DialogDescription>
          </DialogHeader>

          {errorMessage ? (
            <div
              aria-live="polite"
              className="rounded-md border border-amber-400/30 bg-amber-300/8 px-3 py-2 text-sm text-amber-100"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/65">
            <p className="inline-flex items-center gap-2">
              <FileBadge2 className="size-4 text-bleyd-accent" aria-hidden="true" />
              Accepted proof can be a relationship document, tournament participation photo, or similar supporting evidence.
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="additional-slot-proof-front" className="text-xs uppercase tracking-[0.14em] text-white/65">
                Primary Proof
              </label>
              <Input
                id="additional-slot-proof-front"
                name="id_front_image"
                type="file"
                accept="image/*"
                className="border-white/12 bg-white/[0.03] text-white file:mr-3 file:rounded-sm file:border-0 file:bg-bleyd-accent/18 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                onChange={(event) => {
                  setFrontImage(event.target.files?.[0] ?? null)
                  setFieldErrors((current) => {
                    if (!current.id_front_image) {
                      return current
                    }

                    const next = { ...current }
                    delete next.id_front_image
                    return next
                  })
                }}
              />
              {firstError(fieldErrors, 'id_front_image') ? (
                <p className="text-xs text-amber-200" aria-live="polite">
                  {firstError(fieldErrors, 'id_front_image')}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="additional-slot-proof-back" className="text-xs uppercase tracking-[0.14em] text-white/65">
                Secondary Proof
              </label>
              <Input
                id="additional-slot-proof-back"
                name="id_back_image"
                type="file"
                accept="image/*"
                className="border-white/12 bg-white/[0.03] text-white file:mr-3 file:rounded-sm file:border-0 file:bg-bleyd-accent/18 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                onChange={(event) => {
                  setBackImage(event.target.files?.[0] ?? null)
                  setFieldErrors((current) => {
                    if (!current.id_back_image) {
                      return current
                    }

                    const next = { ...current }
                    delete next.id_back_image
                    return next
                  })
                }}
              />
              {firstError(fieldErrors, 'id_back_image') ? (
                <p className="text-xs text-amber-200" aria-live="polite">
                  {firstError(fieldErrors, 'id_back_image')}
                </p>
              ) : null}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="muted" onClick={() => handleOpenChange(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Submitting…
                </>
              ) : (
                'Submit Request'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
