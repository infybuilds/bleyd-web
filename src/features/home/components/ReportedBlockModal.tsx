import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../utils/cn'

type ReportedBlockModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenAppealChat: (reportId: number) => void
  reportId: number | null
  onConcede: () => void
  isConcedeLoading: boolean
  message: string | null
  messageTone: 'accent' | 'warning' | 'muted'
}

export function ReportedBlockModal({
  open,
  onOpenChange,
  onOpenAppealChat,
  reportId,
  onConcede,
  isConcedeLoading,
  message,
  messageTone,
}: ReportedBlockModalProps) {
  const isActioning = isConcedeLoading

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && isActioning) {
      return
    }

    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        aria-describedby="reported-block-description"
        onPointerDownOutside={(event) => {
          if (isActioning) {
            event.preventDefault()
          }
        }}
        onEscapeKeyDown={(event) => {
          if (isActioning) {
            event.preventDefault()
          }
        }}
        className="overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,560px)]"
      >
        <DialogTitle className="sr-only">Open Report</DialogTitle>
        <DialogDescription id="reported-block-description" className="sr-only">
          You have an open report against you. You must appeal or concede before starting a new duel.
        </DialogDescription>

        <div className="px-8 pb-10 pt-12 text-center">
          <p className="font-display text-3xl font-semibold uppercase tracking-[0.06em] text-white">
            You Have an Open Report
          </p>

          <p className="mx-auto mt-4 max-w-[36rem] text-sm text-white/82">
            You cannot start a new duel until your open report is resolved. Choose how to proceed.
          </p>

          {message ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge tone={messageTone}>Report</Badge>
              <p
                className={cn(
                  'text-xs',
                  messageTone === 'warning'
                    ? 'text-amber-200'
                    : messageTone === 'accent'
                      ? 'text-bleyd-accent'
                      : 'text-white/72',
                )}
              >
                {message}
              </p>
            </div>
          ) : null}

          <div className="mt-8 flex items-center justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                if (reportId !== null) {
                  onOpenAppealChat(reportId)
                }
              }}
              disabled={isActioning || reportId === null}
              className="h-10 rounded-sm px-6 text-xs uppercase tracking-[0.14em]"
            >
              Appeal
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onConcede}
              disabled={isActioning}
              className="h-10 rounded-sm border-red-500/80 px-6 text-xs uppercase tracking-[0.14em] text-red-400 hover:bg-red-500/15"
            >
              {isConcedeLoading ? 'Conceding...' : 'Concede'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
