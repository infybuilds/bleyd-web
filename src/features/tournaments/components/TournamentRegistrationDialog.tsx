import { useEffect, useId, useState } from 'react'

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

type TournamentRegistrationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  requiresPayment: boolean
  isRegistering: boolean
  errorMessage: string | null
  onSubmit: (options?: { paymentProofFile?: File | null }) => Promise<boolean>
}

export function TournamentRegistrationDialog({
  open,
  onOpenChange,
  requiresPayment,
  isRegistering,
  errorMessage,
  onSubmit,
}: TournamentRegistrationDialogProps) {
  const descriptionId = useId()
  const [paymentProofFile, setPaymentProofFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setPaymentProofFile(null)
      setLocalError(null)
    }
  }, [open])

  async function handleSubmit() {
    if (requiresPayment && !(paymentProofFile instanceof File)) {
      setLocalError('Upload payment proof before completing registration.')
      return
    }

    setLocalError(null)
    const didSucceed = await onSubmit(requiresPayment ? { paymentProofFile } : undefined)

    if (didSucceed) {
      setPaymentProofFile(null)
      onOpenChange(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isRegistering) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent
        className="border-white/12 bg-[#0e1117] text-white sm:max-w-md"
        aria-describedby={descriptionId}
      >
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
            {requiresPayment ? 'Complete Paid Registration' : 'Register For Tournament'}
          </DialogTitle>
          <DialogDescription id={descriptionId} className="text-sm leading-6 text-white/68">
            {requiresPayment
              ? 'Paid tournaments require payment proof when a blader registers. Accepted files: JPG, PNG, WEBP, or PDF up to 4 MB.'
              : 'Confirm your registration for this tournament.'}
          </DialogDescription>
        </DialogHeader>

        {requiresPayment ? (
          <label className="block space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/72">
              Payment Proof
            </span>
            <Input
              type="file"
              name="payment_proof_file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(event) => {
                const nextFile = event.target.files?.[0] ?? null
                setPaymentProofFile(nextFile)
                setLocalError(null)
              }}
              disabled={isRegistering}
              className="border-white/14 bg-black/35 text-sm text-white file:mr-3 file:text-white"
            />
            {paymentProofFile ? (
              <p className="text-xs text-white/58">{paymentProofFile.name}</p>
            ) : null}
          </label>
        ) : null}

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
            onClick={() => onOpenChange(false)}
            disabled={isRegistering}
            className="rounded-sm border border-white/15 bg-black/20 px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => {
              void handleSubmit()
            }}
            disabled={isRegistering}
            className="rounded-sm px-4 text-[11px] font-semibold uppercase tracking-[0.12em]"
          >
            {isRegistering ? 'Registering…' : 'Complete Registration'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
