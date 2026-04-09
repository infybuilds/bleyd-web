import { AlertTriangle, Trash2 } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'

type TournamentDeleteDialogProps = {
  open: boolean
  title: string
  deleteErrorMessage: string | null
  isDeletingTournament: boolean
  onOpenChange: (open: boolean) => void
  onDeleteTournament: () => void
}

export function TournamentDeleteDialog({
  open,
  title,
  deleteErrorMessage,
  isDeletingTournament,
  onOpenChange,
  onDeleteTournament,
}: TournamentDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              Delete Tournament
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-2 text-sm text-white/75">
          <p>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-white">{title}</span>?
          </p>
          <p>
            This permanently removes the tournament, bracket data, players, stations, and related
            settings.
          </p>
        </div>

        {deleteErrorMessage ? <p className="text-xs text-[#f2b36f]">{deleteErrorMessage}</p> : null}

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isDeletingTournament}
            className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDeleteTournament}
            disabled={isDeletingTournament}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-red-500/60 bg-red-500/80 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {isDeletingTournament ? 'Deleting…' : 'Delete Tournament'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
