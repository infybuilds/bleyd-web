import { X } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'
import type {
  MatchModalTab,
  TournamentMatchResource,
} from '../types/tournamentDetail'
import {
  formatLabelFromKey,
  resolveMatchParticipantName,
  resolveMatchStatusKey,
} from '../utils/tournamentDetail'

type TournamentMatchReportModalProps = {
  selectedMatch: TournamentMatchResource | null
  matchModalTab: MatchModalTab
  onSetMatchModalTab: (tab: MatchModalTab) => void
  playerNameById: Map<number, string>
  reportingMatchId: number | null
  onClose: () => void
  reportResult: 'p1' | 'p2'
  onSetReportResult: (result: 'p1' | 'p2') => void
  reportWinnerId: number | null
  onSetReportWinnerId: (winnerId: number | null) => void
  participant1ScoreInput: string
  onSetParticipant1ScoreInput: (value: string) => void
  participant2ScoreInput: string
  onSetParticipant2ScoreInput: (value: string) => void
  reportErrorMessage: string | null
  onSubmit: () => void
}

export function TournamentMatchReportModal({
  selectedMatch,
  matchModalTab,
  onSetMatchModalTab,
  playerNameById,
  reportingMatchId,
  onClose,
  reportResult,
  onSetReportResult,
  reportWinnerId,
  onSetReportWinnerId,
  participant1ScoreInput,
  onSetParticipant1ScoreInput,
  participant2ScoreInput,
  onSetParticipant2ScoreInput,
  reportErrorMessage,
  onSubmit,
}: TournamentMatchReportModalProps) {
  if (!selectedMatch) {
    return null
  }

  const participant1Name = resolveMatchParticipantName(selectedMatch, playerNameById, 1)
  const participant2Name = resolveMatchParticipantName(selectedMatch, playerNameById, 2)

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-3 py-4 sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-bleyd-accent/35 bg-[linear-gradient(160deg,rgba(6,19,22,0.96)_0%,rgba(4,10,14,0.98)_55%,rgba(2,6,9,0.98)_100%)] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.55)]">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-bleyd-accent/25 pb-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetMatchModalTab('details')}
              className={cn(
                'border-b-2 px-1 py-1 text-sm font-semibold transition',
                matchModalTab === 'details'
                  ? 'border-bleyd-accent text-bleyd-accent'
                  : 'border-transparent text-white/65 hover:text-white/85',
              )}
            >
              Match details
            </button>
            <button
              type="button"
              onClick={() => onSetMatchModalTab('report')}
              className={cn(
                'border-b-2 px-1 py-1 text-sm font-semibold transition',
                matchModalTab === 'report'
                  ? 'border-bleyd-accent text-bleyd-accent'
                  : 'border-transparent text-white/65 hover:text-white/85',
              )}
            >
              Report scores
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={reportingMatchId !== null}
            className="inline-flex size-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-black/35 text-white/72 transition hover:border-bleyd-accent/65 hover:text-bleyd-accent disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Close match report modal"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto pr-1">
          {matchModalTab === 'details' ? (
            <div className="space-y-3">
              <CardInset className="border-bleyd-accent/25 bg-black/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">
                    Match {selectedMatch.match_number ?? selectedMatch.id}
                  </p>
                  <Badge>{formatLabelFromKey(resolveMatchStatusKey(selectedMatch))}</Badge>
                </div>
                <div className="mt-2 space-y-1 text-sm text-white/82">
                  <p>{participant1Name}</p>
                  <p>{participant2Name}</p>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-white/60">
                  {selectedMatch.station?.name ? <span>Station: {selectedMatch.station.name}</span> : null}
                  {selectedMatch.round?.round_number ? <span>Round: {selectedMatch.round.round_number}</span> : null}
                  {selectedMatch.round?.bracket ? (
                    <span>Bracket: {formatLabelFromKey(selectedMatch.round.bracket)}</span>
                  ) : null}
                </div>
              </CardInset>
            </div>
          ) : (
            <div className="space-y-3">
              <CardInset className="border-bleyd-accent/25 bg-black/30">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/74">
                  Enter scores
                </p>
                <div className="grid gap-2 md:grid-cols-[1fr_100px]">
                  <label className="text-sm text-white/82">{participant1Name}</label>
                  <input
                    type="number"
                    min={0}
                    value={participant1ScoreInput}
                    onChange={(event) => onSetParticipant1ScoreInput(event.target.value)}
                    className="h-9 rounded-sm border border-white/12 bg-black/35 px-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                  />
                  <label className="text-sm text-white/82">{participant2Name}</label>
                  <input
                    type="number"
                    min={0}
                    value={participant2ScoreInput}
                    onChange={(event) => onSetParticipant2ScoreInput(event.target.value)}
                    className="h-9 rounded-sm border border-white/12 bg-black/35 px-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                  />
                </div>
              </CardInset>

              <CardInset className="border-bleyd-accent/25 bg-black/30">
                <p className="mb-2 text-center text-2xl font-semibold italic text-bleyd-accent">
                  Verify the winner
                </p>
                <div className="mx-auto flex max-w-full flex-col overflow-hidden rounded-md border border-bleyd-accent/35 bg-black/35 sm:max-w-[320px] sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      onSetReportResult('p1')
                      onSetReportWinnerId(selectedMatch.participant1_id ?? null)
                    }}
                    className={cn(
                      'h-9 flex-1 px-3 text-xs font-semibold uppercase tracking-[0.16em] transition',
                      reportResult === 'p1' && reportWinnerId === (selectedMatch.participant1_id ?? null)
                        ? 'bg-bleyd-accent/28 text-white'
                        : 'text-white/70 hover:bg-bleyd-accent/12',
                    )}
                  >
                    {participant1Name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSetReportResult('p2')
                      onSetReportWinnerId(selectedMatch.participant2_id ?? null)
                    }}
                    className={cn(
                      'h-9 flex-1 border-t border-bleyd-accent/30 px-3 text-xs font-semibold uppercase tracking-[0.16em] transition sm:border-l sm:border-t-0',
                      reportResult === 'p2' && reportWinnerId === (selectedMatch.participant2_id ?? null)
                        ? 'bg-bleyd-accent/28 text-white'
                        : 'text-white/70 hover:bg-bleyd-accent/12',
                    )}
                  >
                    {participant2Name}
                  </button>
                </div>
              </CardInset>

              <p className="text-center text-xs text-[#ff0101]">
                Draw is disabled for elimination match reporting.
              </p>
              {reportErrorMessage ? (
                <p className="text-center text-sm text-[#f2b36f]">{reportErrorMessage}</p>
              ) : null}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onSubmit}
                  disabled={reportingMatchId !== null}
                  className="inline-flex h-10 w-full items-center justify-center rounded-full border border-bleyd-accent/70 bg-bleyd-accent/25 px-5 text-sm font-semibold uppercase tracking-[0.12em] text-white transition hover:bg-bleyd-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto sm:min-w-44"
                >
                  {reportingMatchId !== null ? 'Submitting…' : 'Submit Scores'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
