import { useId } from 'react'

import { BleydzAmount } from '../../../components/branding/BleydzCoin'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'

type TournamentRegistrationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  requiresPayment: boolean
  feeAmountBz: number | string | null
  isRegistering: boolean
  errorMessage: string | null
  onSubmit: () => Promise<boolean>
}

export function TournamentRegistrationDialog({
  open,
  onOpenChange,
  requiresPayment,
  feeAmountBz,
  isRegistering,
  errorMessage,
  onSubmit,
}: TournamentRegistrationDialogProps) {
  const descriptionId = useId()
  const parsedFeeAmount = Number(feeAmountBz ?? 0)
  const feeLabel = Number.isFinite(parsedFeeAmount) && parsedFeeAmount > 0
    ? parsedFeeAmount.toFixed(2)
    : null

  async function handleSubmit() {
    const didSucceed = await onSubmit()

    if (didSucceed) {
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
            {requiresPayment ? (
              <>
                This tournament costs{' '}
                {feeLabel ? (
                  <BleydzAmount
                    value={feeLabel}
                    className="inline-flex text-white"
                    valueClassName="leading-none"
                    iconClassName="size-3.5"
                    suffixClassName="tracking-[0.14em]"
                  />
                ) : (
                  'the tournament fee in BZ'
                )}
                . Your wallet will be debited when you register and the fee will go to the organizer.
              </>
            ) : (
              'Confirm your registration for this tournament.'
            )}
          </DialogDescription>
        </DialogHeader>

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
            {isRegistering ? 'Registering…' : requiresPayment ? 'Pay & Register' : 'Complete Registration'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
