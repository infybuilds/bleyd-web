import { useState } from 'react'
import { AlertTriangle, Check, Coins, Trash2, UserPlus, X } from 'lucide-react'

import { CardInset } from '../../../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import type { TournamentPlayerResource } from '../types/tournamentDetail'
import { formatLabelFromKey, normalizeFormatKey } from '../utils/tournamentDetail'
import { AddGuestBladerDialog } from './AddGuestBladerDialog'
import { TournamentParticipantName } from './TournamentParticipantName'

type TournamentPlayersTabProps = {
  players: TournamentPlayerResource[]
  tournamentStatusKey: string
  // PRD-36: supervisors (admins/moderators) can manage — approve/decline joins + seed reassignment.
  canManage: boolean
  // Owner-only: refund, removal, and withdrawal approve/decline stay gated on ownership.
  isOrganizerOwner: boolean
  canRemoveBladers: boolean
  isRandomizingSeeds: boolean
  randomizeSeedsError: string | null
  onRandomizeSeeds: () => void
  canAddGuestBlader: boolean
  isGuestRosterFull: boolean
  playersCount: number
  maxPlayers: number | null
  isAddGuestDialogOpen: boolean
  isAddingGuest: boolean
  guestErrorMessage: string | null
  tournamentCategoryLabel?: string | null
  onOpenAddGuestDialog: () => void
  onCloseAddGuestDialog: () => void
  onAddGuest: (bladerName: string) => Promise<boolean>
  deleteTargetPlayer: TournamentPlayerResource | null
  isDeletingPlayer: boolean
  deleteErrorMessage: string | null
  onOpenDeletePlayerDialog: (player: TournamentPlayerResource) => void
  onCloseDeletePlayerDialog: () => void
  onDeletePlayer: () => void
  // PRD-17: organizer approve/decline for pending (requested) players.
  actioningPlayerId?: number | null
  onApprovePlayer?: (player: TournamentPlayerResource) => void
  onDeclinePlayer?: (player: TournamentPlayerResource) => void
  onApproveWithdrawal?: (player: TournamentPlayerResource) => void
  onDeclineWithdrawal?: (player: TournamentPlayerResource) => void
  onRefundPlayer?: (player: TournamentPlayerResource) => void
}

export function TournamentPlayersTab({
  players,
  tournamentStatusKey,
  canManage,
  isOrganizerOwner,
  canRemoveBladers,
  isRandomizingSeeds,
  randomizeSeedsError,
  onRandomizeSeeds,
  canAddGuestBlader,
  isGuestRosterFull,
  playersCount,
  maxPlayers,
  isAddGuestDialogOpen,
  isAddingGuest,
  guestErrorMessage,
  tournamentCategoryLabel,
  onOpenAddGuestDialog,
  onCloseAddGuestDialog,
  onAddGuest,
  deleteTargetPlayer,
  isDeletingPlayer,
  deleteErrorMessage,
  onOpenDeletePlayerDialog,
  onCloseDeletePlayerDialog,
  onDeletePlayer,
  actioningPlayerId = null,
  onApprovePlayer,
  onDeclinePlayer,
  onApproveWithdrawal,
  onDeclineWithdrawal,
  onRefundPlayer,
}: TournamentPlayersTabProps) {
  // PRD-34: confirm before refunding a still-registered blader.
  const [refundTarget, setRefundTarget] = useState<TournamentPlayerResource | null>(null)
  const canRandomizeSeeds =
    canManage &&
    (normalizeFormatKey(tournamentStatusKey) === 'registration_open' ||
      normalizeFormatKey(tournamentStatusKey) === 'registration_closed')

  return (
    <>
      {canRandomizeSeeds || canAddGuestBlader ? (
        <CardInset className="border-bleyd-accent/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-white/65">
              Manage walk-ins and seed order before bracket generation.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {canAddGuestBlader ? (
                <button
                  type="button"
                  onClick={onOpenAddGuestDialog}
                  disabled={isGuestRosterFull}
                  title={
                    isGuestRosterFull
                      ? `Tournament is full (${playersCount}/${maxPlayers})`
                      : undefined
                  }
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/85 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <UserPlus className="size-3.5" aria-hidden="true" />
                  {isGuestRosterFull
                    ? `Tournament full (${playersCount}/${maxPlayers})`
                    : 'Add guest bladers'}
                </button>
              ) : null}
              {canRandomizeSeeds ? (
                <button
                  type="button"
                  onClick={onRandomizeSeeds}
                  disabled={isRandomizingSeeds}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isRandomizingSeeds ? 'Randomizing…' : 'Randomize Seeds'}
                </button>
              ) : null}
            </div>
          </div>
          {randomizeSeedsError ? (
            <p className="mt-1 text-xs text-[#f2b36f]">{randomizeSeedsError}</p>
          ) : null}
        </CardInset>
      ) : null}

      {players.length === 0 ? (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          No bladers joined this tournament yet.
        </CardInset>
      ) : (
        <CardInset className="border-white/10 p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
            <thead>
              <tr>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  Blader
                </th>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  Status
                </th>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  Seed
                </th>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  W-L-D
                </th>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  Score
                </th>
                <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">
                  Check-In
                </th>
                {canManage ? (
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]" />
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {players.map((player) => (
                <tr key={player.id}>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/82">
                    <TournamentParticipantName player={player} />
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                    {formatLabelFromKey(player.status)}
                    {player.withdrawal_status === 'requested' ? (
                      <span className="ml-1.5 rounded-sm border border-[#f2b36f]/40 bg-[#f2b36f]/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#f2b36f]">
                        Withdrawal requested
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                    {player.seed ?? '-'}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                    {`${player.wins ?? 0}-${player.losses ?? 0}-${player.draws ?? 0}`}
                  </td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/72">{player.score ?? '-'}</td>
                  <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                    {player.checked_in_at ? 'Checked In' : 'Not Checked In'}
                  </td>
                  {canManage ? (
                    <td className="whitespace-nowrap px-2.5 py-2 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!player.is_guest && player.status === 'pending' && onApprovePlayer ? (
                          <button
                            type="button"
                            onClick={() => onApprovePlayer(player)}
                            disabled={actioningPlayerId === player.id}
                            className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/12 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:bg-bleyd-accent/20 disabled:opacity-50"
                            aria-label={`Approve ${player.display_name ?? player.user?.blader_name ?? 'blader'}`}
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                            {actioningPlayerId === player.id ? '…' : 'Approve'}
                          </button>
                        ) : null}
                        {!player.is_guest && player.status === 'pending' && onDeclinePlayer ? (
                          <button
                            type="button"
                            onClick={() => onDeclinePlayer(player)}
                            disabled={actioningPlayerId === player.id}
                            className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-[#f2b36f]/45 bg-[#f2b36f]/10 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 disabled:opacity-50"
                            aria-label={`Decline ${player.display_name ?? player.user?.blader_name ?? 'blader'}`}
                          >
                            <X className="size-3.5" aria-hidden="true" />
                            Decline
                          </button>
                        ) : null}
                        {isOrganizerOwner && canRemoveBladers && !player.is_guest && player.withdrawal_status === 'requested' && onApproveWithdrawal ? (
                          <button
                            type="button"
                            onClick={() => onApproveWithdrawal(player)}
                            disabled={actioningPlayerId === player.id}
                            className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/12 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:bg-bleyd-accent/20 disabled:opacity-50"
                            aria-label={`Approve withdrawal for ${player.user?.blader_name ?? 'blader'}`}
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                            Approve WD
                          </button>
                        ) : null}
                        {isOrganizerOwner && !player.is_guest && player.withdrawal_status === 'requested' && onDeclineWithdrawal ? (
                          <button
                            type="button"
                            onClick={() => onDeclineWithdrawal(player)}
                            disabled={actioningPlayerId === player.id}
                            className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-[#f2b36f]/45 bg-[#f2b36f]/10 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 disabled:opacity-50"
                            aria-label={`Decline withdrawal for ${player.user?.blader_name ?? 'blader'}`}
                          >
                            <X className="size-3.5" aria-hidden="true" />
                            Decline WD
                          </button>
                        ) : null}
                        {isOrganizerOwner && canRemoveBladers && !player.is_guest && player.paid_registration && onRefundPlayer ? (
                          player.is_registration_refunded ? (
                            <span className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-white/12 bg-white/5 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/45">
                              Refunded
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRefundTarget(player)}
                              disabled={actioningPlayerId === player.id}
                              className="inline-flex h-7 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/40 bg-bleyd-accent/10 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:bg-bleyd-accent/20 disabled:opacity-50"
                              aria-label={`Refund ${player.user?.blader_name ?? 'blader'}`}
                            >
                              <Coins className="size-3.5" aria-hidden="true" />
                              Refund
                            </button>
                          )
                        ) : null}
                        {isOrganizerOwner && canRemoveBladers ? (
                          <button
                            type="button"
                            onClick={() => onOpenDeletePlayerDialog(player)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
                            aria-label={`Remove ${player.is_guest ? 'guest ' : ''}${player.display_name ?? player.user?.blader_name ?? 'blader'}`}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </CardInset>
      )}

      <AddGuestBladerDialog
        open={isAddGuestDialogOpen}
        isSubmitting={isAddingGuest}
        errorMessage={guestErrorMessage}
        categoryLabel={tournamentCategoryLabel}
        onOpenChange={(open) => {
          if (open) {
            onOpenAddGuestDialog()
          } else {
            onCloseAddGuestDialog()
          }
        }}
        onSubmit={onAddGuest}
      />

      <Dialog
        open={deleteTargetPlayer !== null}
        onOpenChange={(open) => {
          if (!open && !isDeletingPlayer) {
            onCloseDeletePlayerDialog()
          }
        }}
      >
        <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
              <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                {deleteTargetPlayer?.is_guest ? 'Remove guest blader' : 'Remove Blader'}
              </DialogTitle>
            </div>
          </DialogHeader>

          <p className="text-sm text-white/75">
            Are you sure you want to remove{' '}
            <span className="font-semibold text-white">
              {deleteTargetPlayer?.display_name ?? deleteTargetPlayer?.user?.blader_name ?? `Blader #${deleteTargetPlayer?.id}`}
            </span>{' '}
            from this tournament?{' '}
            {deleteTargetPlayer?.is_guest
              ? 'This guest has no Bleyd account or wallet transaction to refund.'
              : 'This action cannot be undone.'}
          </p>

          {deleteErrorMessage ? <p className="text-xs text-[#f2b36f]">{deleteErrorMessage}</p> : null}

          <DialogFooter>
            <button
              type="button"
              onClick={onCloseDeletePlayerDialog}
              disabled={isDeletingPlayer}
              className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onDeletePlayer}
              disabled={isDeletingPlayer}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-red-500/60 bg-red-500/80 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {isDeletingPlayer ? 'Removing…' : deleteTargetPlayer?.is_guest ? 'Remove guest' : 'Remove Blader'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={refundTarget !== null} onOpenChange={(open) => { if (!open) setRefundTarget(null) }}>
        <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Refund this blader?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-white/70">
            Are you sure you want to give{' '}
            <span className="text-white">{refundTarget?.user?.blader_name ?? 'this blader'}</span> a refund?
            The blader will remain in the tournament once confirmed.
          </p>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setRefundTarget(null)}
              className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={refundTarget != null && actioningPlayerId === refundTarget.id}
              onClick={() => {
                if (refundTarget && onRefundPlayer) {
                  onRefundPlayer(refundTarget)
                }
                setRefundTarget(null)
              }}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/85 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Coins className="size-3.5" aria-hidden="true" />
              Confirm Refund
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
