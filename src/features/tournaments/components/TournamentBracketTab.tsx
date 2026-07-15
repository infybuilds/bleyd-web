import { useEffect, useState } from 'react'

import { SquarePen } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'
import type {
  EliminationPodiumEntry,
  TournamentDoubleEliminationLanes,
  TournamentMatchResource,
  TournamentPlayerResource,
  TournamentRoundResource,
  TournamentSwissSettingsResource,
} from '../types/tournamentDetail'
import {
  buildDoubleStageLocalRoundNumberByRoundId,
  getDoubleEliminationLanes,
} from '../utils/tournamentDetailDerived'
import {
  canEditTournamentMatch,
  formatLabelFromKey,
  normalizeFormatKey,
  resolveMatchParticipantName,
  resolveMatchStatusKey,
} from '../utils/tournamentDetail'

type TournamentBracketTabProps = {
  formatKey: string
  typeLabel: string
  rounds: TournamentRoundResource[]
  matches: TournamentMatchResource[]
  players: TournamentPlayerResource[]
  orderedRounds: TournamentRoundResource[]
  matchesGroupedByRound: Map<number, TournamentMatchResource[]>
  playerNameById: Map<number, string>
  isSingleElimination: boolean
  isEliminationFormat: boolean
  doubleEliminationLanes: TournamentDoubleEliminationLanes
  eliminationPodium: EliminationPodiumEntry[]
  isOrganizerOwner: boolean
  isTournamentOngoing: boolean
  swissSettings: TournamentSwissSettingsResource | null
  reportingMatchId: number | null
  onOpenMatchReportModal: (match: TournamentMatchResource) => void
  isGeneratingSwissRound: boolean
  generateSwissRoundError: string | null
  isSavingSwissRounds: boolean
  saveSwissRoundsError: string | null
  onSaveSwissRounds: (totalRounds: number) => void
  onGenerateSwissNextRound: () => void
  isGeneratingDoubleStageFinals: boolean
  generateDoubleStageFinalsError: string | null
  onGenerateDoubleStageFinals: () => void
}

type EliminationMode = 'single_elimination' | 'double_elimination'

function formatPlacementLabel(placement: number): string {
  const mod100 = placement % 100
  const mod10 = placement % 10
  const suffix =
    mod100 >= 11 && mod100 <= 13
      ? 'th'
      : mod10 === 1
        ? 'st'
        : mod10 === 2
          ? 'nd'
          : mod10 === 3
            ? 'rd'
            : 'th'

  return `${placement}${suffix} place`
}

export function TournamentBracketTab({
  formatKey,
  typeLabel,
  rounds,
  matches,
  players,
  orderedRounds,
  matchesGroupedByRound,
  playerNameById,
  isSingleElimination,
  isEliminationFormat,
  doubleEliminationLanes,
  eliminationPodium,
  isOrganizerOwner,
  isTournamentOngoing,
  swissSettings,
  reportingMatchId,
  onOpenMatchReportModal,
  isGeneratingSwissRound,
  generateSwissRoundError,
  isSavingSwissRounds,
  saveSwissRoundsError,
  onSaveSwissRounds,
  onGenerateSwissNextRound,
  isGeneratingDoubleStageFinals,
  generateDoubleStageFinalsError,
  onGenerateDoubleStageFinals,
}: TournamentBracketTabProps) {
  const configuredSwissTotalRounds = swissSettings?.total_rounds ?? null
  const swissMaxRounds = swissSettings?.maximum_total_rounds ?? null
  const swissLockedMin =
    swissSettings?.locked_minimum_total_rounds ?? swissSettings?.initial_total_rounds ?? configuredSwissTotalRounds
  const [draftSwissRounds, setDraftSwissRounds] = useState<number | null>(configuredSwissTotalRounds)
  useEffect(() => {
    setDraftSwissRounds(configuredSwissTotalRounds)
  }, [configuredSwissTotalRounds])

  const allMatchesDone =
    matches.length > 0 &&
    matches.every((match) => {
      const status = resolveMatchStatusKey(match)
      return status === 'completed' || status === 'bye'
    })

  const playerSeedById = new Map<number, string>()
  players.forEach((player) => {
    playerSeedById.set(player.id, player.seed === null || player.seed === undefined ? '' : String(player.seed))
  })

  const isDoubleStage = formatKey === 'double_stage'
  const doubleStageFinalsRounds = isDoubleStage
    ? orderedRounds.filter((round) => {
        const bracketType = normalizeFormatKey(round.bracket_type)
        return (
          round.group_number === null &&
          (bracketType === 'single_elimination' || bracketType === 'double_elimination')
        )
      })
    : []
  const doubleStageFinalsMode: EliminationMode | null =
    doubleStageFinalsRounds.length > 0
      ? (() => {
          const bracketType = normalizeFormatKey(doubleStageFinalsRounds[0]?.bracket_type)
          if (bracketType === 'single_elimination' || bracketType === 'double_elimination') {
            return bracketType
          }

          return null
        })()
      : null
  const hasDoubleStageEliminationFinals = isDoubleStage && doubleStageFinalsMode !== null
  const doubleStageFinalRoundIds = new Set<number>(doubleStageFinalsRounds.map((round) => round.id))
  const doubleStageGroupRounds = hasDoubleStageEliminationFinals
    ? orderedRounds.filter((round) => !doubleStageFinalRoundIds.has(round.id))
    : orderedRounds
  const doubleStageFinalsLanes =
    hasDoubleStageEliminationFinals && doubleStageFinalsMode === 'double_elimination'
      ? getDoubleEliminationLanes(doubleStageFinalsRounds)
      : null
  const doubleStageLocalRoundNumberByRoundId = isDoubleStage
    ? buildDoubleStageLocalRoundNumberByRoundId(
        doubleStageGroupRounds.filter((round) => round.group_number != null),
      )
    : new Map<number, number>()
  const maxRoundNumber = rounds.length > 0 ? Math.max(...rounds.map((round) => round.round_number)) : 0
  const lastRoundMatches = matches.filter(
    (match) => (match.round?.round_number ?? 0) === maxRoundNumber,
  )
  const lastRoundAllDone =
    lastRoundMatches.length > 0 &&
    lastRoundMatches.every((match) => {
      const status = resolveMatchStatusKey(match)
      return status === 'completed' || status === 'bye'
    })
  const swissRoundsCount = isDoubleStage
    ? orderedRounds.filter((round) => normalizeFormatKey(round.bracket_type) === 'swiss').length
    : rounds.length
  const hasFinalsGenerated = rounds.some((round) => {
    const bracketType = normalizeFormatKey(round.bracket_type)
    return (
      round.group_number === null &&
      (bracketType === 'single_elimination' || bracketType === 'double_elimination')
    )
  })

  const showGenerateSwissRoundButton =
    isOrganizerOwner &&
    formatKey === 'swiss' &&
    isTournamentOngoing &&
    swissRoundsCount > 0 &&
    (configuredSwissTotalRounds === null || swissRoundsCount < configuredSwissTotalRounds) &&
    lastRoundAllDone

  const showGenerateDoubleStageFinalsButton =
    isOrganizerOwner &&
    formatKey === 'double_stage' &&
    isTournamentOngoing &&
    allMatchesDone &&
    !hasFinalsGenerated

  const showSwissRoundControl =
    isOrganizerOwner &&
    (formatKey === 'swiss' || (isDoubleStage && swissSettings !== null)) &&
    configuredSwissTotalRounds !== null

  const swissRoundOptions: number[] = []
  if (showSwissRoundControl && swissLockedMin !== null && swissMaxRounds !== null) {
    for (let i = swissLockedMin; i <= swissMaxRounds; i++) {
      swissRoundOptions.push(i)
    }
  }

  const canSaveSwissRounds =
    draftSwissRounds !== null &&
    draftSwissRounds !== configuredSwissTotalRounds &&
    !isSavingSwissRounds

  function renderMatchNode(match: TournamentMatchResource) {
    const winnerId = match.winner_player_id ?? null
    const p1Id = match.participant1_id ?? null
    const p2Id = match.participant2_id ?? null
    const p1IsWinner = winnerId !== null && p1Id === winnerId
    const p2IsWinner = winnerId !== null && p2Id === winnerId
    const canEdit = canEditTournamentMatch(match, {
      isOrganizerOwner,
      isTournamentOngoing,
    })
    const isReportingThisMatch = reportingMatchId === match.id
    const statusKey = resolveMatchStatusKey(match)
    const shouldShowStatusBadge = isReportingThisMatch || statusKey !== 'bye'

    return (
      <div
        key={match.id}
        className="rounded-sm border border-white/12 bg-[#2d2d2f]/65 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]"
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/65">
            Match {match.match_number ?? match.id}
          </p>
          <div className="flex items-center gap-1">
            {shouldShowStatusBadge ? (
              <Badge>{isReportingThisMatch ? 'Saving' : formatLabelFromKey(statusKey)}</Badge>
            ) : null}
            {canEdit ? (
              <button
                type="button"
                onClick={() => onOpenMatchReportModal(match)}
                disabled={reportingMatchId !== null}
                className="inline-flex size-6 items-center justify-center rounded-sm border border-white/20 bg-black/25 text-white/70 transition hover:border-bleyd-accent/70 hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label={`Edit result for match ${match.match_number ?? match.id}`}
              >
                <SquarePen className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div
          className={cn(
            'flex items-center justify-between gap-2 rounded-[3px] bg-black/35 px-2 py-1',
            p1IsWinner && 'ring-1 ring-bleyd-accent/45',
          )}
        >
          <p className={cn('truncate text-xs text-white/82', p1IsWinner && 'text-bleyd-accent')}>
            {resolveMatchParticipantName(match, playerNameById, 1)}
          </p>
          <p className="text-xs font-semibold text-white/85">{match.participant1_score ?? '-'}</p>
        </div>
        <div
          className={cn(
            'mt-1 flex items-center justify-between gap-2 rounded-[3px] bg-black/35 px-2 py-1',
            p2IsWinner && 'ring-1 ring-bleyd-accent/45',
          )}
        >
          <p className={cn('truncate text-xs text-white/82', p2IsWinner && 'text-bleyd-accent')}>
            {resolveMatchParticipantName(match, playerNameById, 2)}
          </p>
          <p className="text-xs font-semibold text-white/85">{match.participant2_score ?? '-'}</p>
        </div>
        {match.placement_match_for ? (
          <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/52">
            Placement #{match.placement_match_for}
          </p>
        ) : null}
      </div>
    )
  }

  function renderBracketTreeMatchNode(
    match: TournamentMatchResource,
    options: {
      displayMatchNumber?: number | null
      showIncomingConnector: boolean
      showOutgoingConnector: boolean
      showMergeVertical: boolean
      verticalHeight: number
    },
  ) {
    const winnerId = match.winner_player_id ?? null
    const p1Id = match.participant1_id ?? null
    const p2Id = match.participant2_id ?? null
    const p1IsWinner = winnerId !== null && p1Id === winnerId
    const p2IsWinner = winnerId !== null && p2Id === winnerId
    const canEdit = canEditTournamentMatch(match, {
      isOrganizerOwner,
      isTournamentOngoing,
    })
    const isReportingThisMatch = reportingMatchId === match.id

    function renderBracketPlayerRow(row: {
      seedLabel: string
      name: string
      isWinner: boolean
      isEmpty?: boolean
      score: string
    }) {
      const rowIsEmpty = row.isEmpty === true
      const shouldHideName = rowIsEmpty && row.name !== 'BYE'
      return (
        <div className="flex h-7 items-stretch overflow-hidden rounded-[1px]">
          <div className="flex w-7 shrink-0 items-center justify-center bg-[#17382d] text-[10px] leading-none text-white/90">
            {rowIsEmpty ? '' : row.seedLabel}
          </div>
          <div
            className={cn(
              'flex min-w-0 flex-1 items-center px-2.5',
              rowIsEmpty ? 'bg-[#1f4336]/85' : 'bg-[#2f5f4f]',
            )}
          >
            <p
              className={cn(
                'truncate font-mono text-[10px] leading-none text-white/92 sm:text-[11px]',
                shouldHideName && 'text-white/0',
              )}
            >
              {row.name}
            </p>
          </div>
          <div
            className={cn(
              'flex w-8 shrink-0 items-center justify-center text-[10px] font-semibold leading-none',
              row.isWinner ? 'bg-[#12e2cc] text-[#03272d]' : 'bg-[#1b4538] text-white/85',
            )}
          >
            {row.score}
          </div>
        </div>
      )
    }

    const p1SeedLabel = p1Id ? playerSeedById.get(p1Id) ?? '' : ''
    const p2SeedLabel = p2Id ? playerSeedById.get(p2Id) ?? '' : ''
    const p1Name = p1Id ? resolveMatchParticipantName(match, playerNameById, 1) : 'TBD'
    const p2Name = p2Id
      ? resolveMatchParticipantName(match, playerNameById, 2)
      : match.is_bye
        ? 'BYE'
        : 'TBD'
    const p1Score =
      match.participant1_score === null || match.participant1_score === undefined
        ? '-'
        : String(match.participant1_score)
    const p2Score =
      match.participant2_score === null || match.participant2_score === undefined
        ? '-'
        : String(match.participant2_score)

    const resolvedDisplayMatchNumber = options.displayMatchNumber ?? match.match_number ?? match.id

    return (
      <div className="relative h-[60px]">
        <span className="absolute -left-3 top-1/2 -translate-y-1/2 font-mono text-[13px] leading-none text-white/65">
          {resolvedDisplayMatchNumber}
        </span>

        {match.placement_match_for ? (
          <span className="absolute -top-4 left-0 text-[9px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/80">
            {formatPlacementLabel(match.placement_match_for)}
          </span>
        ) : null}

        <div className="relative space-y-1">
          {renderBracketPlayerRow({
            seedLabel: p1SeedLabel,
            name: p1Name,
            isWinner: p1IsWinner,
            isEmpty: !p1Id,
            score: p1Score,
          })}
          {renderBracketPlayerRow({
            seedLabel: p2SeedLabel,
            name: p2Name,
            isWinner: p2IsWinner,
            isEmpty: !p2Id && Boolean(match.is_bye),
            score: p2Score,
          })}
        </div>

        {canEdit ? (
          <button
            type="button"
            onClick={() => onOpenMatchReportModal(match)}
            disabled={reportingMatchId !== null}
            className="absolute right-1 top-1/2 z-20 inline-flex size-4 -translate-y-1/2 items-center justify-center rounded-sm border border-white/20 bg-black/40 text-white/72 transition hover:border-bleyd-accent/70 hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`Edit result for match ${resolvedDisplayMatchNumber}`}
          >
            <SquarePen className="size-2.5" aria-hidden="true" />
          </button>
        ) : null}

        {isReportingThisMatch ? (
          <span
            className="absolute right-0 top-[calc(100%+2px)] text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80"
            aria-live="polite"
          >
            Saving
          </span>
        ) : null}

        {options.showOutgoingConnector ? (
          <div className="pointer-events-none absolute left-[calc(100%+6px)] top-1/2 h-px w-[12px] -translate-y-1/2 bg-white/72" />
        ) : null}
        {options.showMergeVertical ? (
          <div
            className="pointer-events-none absolute left-[calc(100%+18px)] top-1/2 w-px bg-white/72"
            style={{ height: `${options.verticalHeight}px` }}
          />
        ) : null}
        {options.showMergeVertical ? (
          <div
            className="pointer-events-none absolute left-[calc(100%+18px)] h-px w-[14px] bg-white/72"
            style={{ top: `calc(50% + ${options.verticalHeight / 2}px)` }}
          />
        ) : null}
        {options.showIncomingConnector ? (
          <div className="pointer-events-none absolute -left-[38px] top-1/2 h-px w-[20px] -translate-y-1/2 bg-white/72" />
        ) : null}
      </div>
    )
  }

  function renderEliminationRoundColumns(
    roundItems: TournamentRoundResource[],
    options: {
      eliminationMode: EliminationMode
      laneLabel?: string
    },
  ) {
    const laneLabel = options.laneLabel

    if (roundItems.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-6 text-center text-sm text-white/65">
          No rounds available for this bracket lane yet.
        </CardInset>
      )
    }

    const matchHeightPx = 60
    const baseGapPx = 8
    const roundMatchMap = new Map<number, TournamentMatchResource[]>()
    const isSingleEliminationLane = options.eliminationMode === 'single_elimination'
    const isPrimarySingleEliminationLane = isSingleEliminationLane && !laneLabel

    function getRoundMatchesForDisplay(
      list: TournamentMatchResource[],
      roundIndex: number,
      totalRounds: number,
    ) {
      const isFinalRound = roundIndex === totalRounds - 1

      return [...list].sort((a, b) => {
        if (isPrimarySingleEliminationLane && isFinalRound) {
          const aIsPlacement = Boolean(a.placement_match_for)
          const bIsPlacement = Boolean(b.placement_match_for)
          if (aIsPlacement !== bIsPlacement) {
            return aIsPlacement ? 1 : -1
          }

          if (aIsPlacement && bIsPlacement) {
            return (a.placement_match_for ?? Number.MAX_SAFE_INTEGER) -
              (b.placement_match_for ?? Number.MAX_SAFE_INTEGER)
          }
        }

        const byMatchNumber =
          (a.match_number ?? Number.MAX_SAFE_INTEGER) - (b.match_number ?? Number.MAX_SAFE_INTEGER)
        if (byMatchNumber !== 0) {
          return byMatchNumber
        }

        return a.id - b.id
      })
    }

    const displayMatchNumberById = new Map<number, number>()
    let displayCursor = 1

    roundItems.forEach((round) => {
      const roundIndex = roundItems.findIndex((entry) => entry.id === round.id)
      const roundMatches = getRoundMatchesForDisplay(
        matchesGroupedByRound.get(round.id) ?? [],
        roundIndex,
        roundItems.length,
      )
      roundMatchMap.set(round.id, roundMatches)

      roundMatches.forEach((match) => {
        displayMatchNumberById.set(match.id, displayCursor++)
      })
    })

    const groupedByTargetMatch = new Map<number, TournamentMatchResource[]>()
    const hasOutgoingEdge = new Set<number>()
    const visibleMatchIds = new Set<number>(displayMatchNumberById.keys())
    const visibleMatchById = new Map<number, TournamentMatchResource>()
    roundItems.forEach((round) => {
      const roundMatches = roundMatchMap.get(round.id) ?? []
      roundMatches.forEach((match) => {
        visibleMatchById.set(match.id, match)
      })
    })

    roundItems.forEach((round) => {
      const roundMatches = roundMatchMap.get(round.id) ?? []
      roundMatches.forEach((match) => {
        const rawTargets = isSingleEliminationLane
          ? [match.next_match_id]
          : [match.next_match_id, match.loser_next_match_id]

        const targets = rawTargets.filter(
          (targetId): targetId is number =>
            typeof targetId === 'number' &&
            targetId > 0 &&
            visibleMatchIds.has(targetId) &&
            !(
              isSingleEliminationLane &&
              Boolean(visibleMatchById.get(targetId)?.placement_match_for)
            ),
        )
        const uniqueTargets = [...new Set(targets)]
        if (uniqueTargets.length === 0) {
          return
        }

        hasOutgoingEdge.add(match.id)
        uniqueTargets.forEach((targetId) => {
          const bucket = groupedByTargetMatch.get(targetId) ?? []
          bucket.push(match)
          groupedByTargetMatch.set(targetId, bucket)
        })
      })
    })

    const incomingCountByMatch = new Map<number, number>()
    const matchTopById = new Map<number, number>()
    const columnHeightByRoundId = new Map<number, number>()

    roundItems.forEach((round) => {
      const roundMatches = roundMatchMap.get(round.id) ?? []
      let previousBottomPx = 0

      roundMatches.forEach((match, index) => {
        const visibleIncomingMatches = (groupedByTargetMatch.get(match.id) ?? []).filter((sourceMatch) =>
          matchTopById.has(sourceMatch.id),
        )

        // Placement (consolation) matches carry a label above the box; give them
        // extra headroom so it never overlaps the match stacked above.
        const gapBeforeMatch =
          isSingleEliminationLane && Boolean(match.placement_match_for) ? 24 : baseGapPx

        const desiredTopPx =
          visibleIncomingMatches.length > 0
            ? visibleIncomingMatches.reduce(
                (sum, sourceMatch) => sum + (matchTopById.get(sourceMatch.id) ?? 0) + matchHeightPx / 2,
                0,
              ) /
                visibleIncomingMatches.length -
              matchHeightPx / 2
            : index === 0
              ? 0
              : previousBottomPx + gapBeforeMatch

        const minimumTopPx = index === 0 ? 0 : previousBottomPx + gapBeforeMatch
        const resolvedTopPx = Math.max(desiredTopPx, minimumTopPx)

        matchTopById.set(match.id, resolvedTopPx)
        previousBottomPx = resolvedTopPx + matchHeightPx
      })

      columnHeightByRoundId.set(
        round.id,
        Math.max(previousBottomPx, roundMatches.length === 0 ? 56 : matchHeightPx),
      )
    })

    const connectorMap = new Map<number, { showMergeVertical: boolean; verticalHeight: number }>()
    groupedByTargetMatch.forEach((bucket, targetMatchId) => {
      const orderedBucket = [...bucket]
        .filter((match) => matchTopById.has(match.id))
        .sort((a, b) => (matchTopById.get(a.id) ?? 0) - (matchTopById.get(b.id) ?? 0))

      incomingCountByMatch.set(targetMatchId, orderedBucket.length)

      const firstMatch = orderedBucket[0]
      const lastMatch = orderedBucket[orderedBucket.length - 1]
      const verticalHeight =
        firstMatch && lastMatch
          ? Math.max((matchTopById.get(lastMatch.id) ?? 0) - (matchTopById.get(firstMatch.id) ?? 0), 0)
          : 0

      orderedBucket.forEach((match, index) => {
        connectorMap.set(match.id, {
          showMergeVertical: index === 0 && orderedBucket.length > 1,
          verticalHeight: index === 0 ? verticalHeight : 0,
        })
      })
    })

    return (
      <div className="-mx-3 sm:-mx-4 overflow-x-auto overflow-y-hidden pb-2 [touch-action:pan-x]">
        <CardInset className="w-max min-w-full border-white/10">
          {laneLabel ? (
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/78">
              {laneLabel}
            </p>
          ) : null}
          <p className="mb-2 text-[11px] text-white/50 sm:hidden">
            Swipe horizontally to view the full bracket.
          </p>
          <div className="inline-flex min-w-max snap-x snap-mandatory items-start gap-6 pl-5 pr-4 sm:gap-10 sm:pl-6 sm:pr-6">
            {roundItems.map((round, roundIndex) => {
              const roundMatches = roundMatchMap.get(round.id) ?? []
              const explicitRoundLabel = round.group_name?.trim()
              let computedRoundLabel = `Round ${round.round_number}`

              if (isPrimarySingleEliminationLane && !explicitRoundLabel) {
                const roundsLeft = roundItems.length - roundIndex - 1
                if (roundsLeft === 0) {
                  computedRoundLabel = 'Finals'
                } else if (roundsLeft === 1) {
                  computedRoundLabel = 'Semifinals'
                } else if (roundsLeft === 2) {
                  computedRoundLabel = 'Quarterfinals'
                } else {
                  computedRoundLabel = `Round ${round.round_number}`
                }
              }

              const roundLabel = explicitRoundLabel || computedRoundLabel
              const isLastRoundInLane = roundIndex === roundItems.length - 1
              const columnHeightPx = columnHeightByRoundId.get(round.id) ?? matchHeightPx
              const primaryLastRoundIncomingTargetId =
                isSingleEliminationLane && isLastRoundInLane && roundMatches.length > 1
                  ? [...roundMatches]
                      .sort((a, b) => {
                        const incomingA = incomingCountByMatch.get(a.id) ?? 0
                        const incomingB = incomingCountByMatch.get(b.id) ?? 0
                        if (incomingA !== incomingB) {
                          return incomingB - incomingA
                        }

                        const aIsPlacement = Boolean(a.placement_match_for)
                        const bIsPlacement = Boolean(b.placement_match_for)
                        if (aIsPlacement !== bIsPlacement) {
                          return aIsPlacement ? 1 : -1
                        }

                        const displayA = displayMatchNumberById.get(a.id) ?? Number.MAX_SAFE_INTEGER
                        const displayB = displayMatchNumberById.get(b.id) ?? Number.MAX_SAFE_INTEGER
                        if (displayA !== displayB) {
                          return displayA - displayB
                        }

                        return a.id - b.id
                      })[0]?.id ?? null
                  : null

              return (
                <div key={round.id} className="w-[188px] shrink-0 snap-start sm:w-[220px]">
                  <div className="mb-2 px-2 py-1 text-center">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/72">
                      {roundLabel}
                    </p>
                  </div>
                  <div className="relative" style={{ height: `${columnHeightPx}px` }}>
                    {roundMatches.length === 0 ? (
                      <div className="rounded-sm border border-white/10 bg-black/20 px-2 py-4 text-center text-xs text-white/50">
                        Waiting for matches
                      </div>
                    ) : (
                      roundMatches.map((match) => {
                        const incomingCount = incomingCountByMatch.get(match.id) ?? 0
                        const isPlacementMatch =
                          isSingleEliminationLane && Boolean(match.placement_match_for)
                        const isPrimaryLastRoundIncomingTarget = Boolean(
                          primaryLastRoundIncomingTargetId &&
                            match.id === primaryLastRoundIncomingTargetId &&
                            isSingleEliminationLane &&
                            isLastRoundInLane &&
                            roundMatches.length > 1,
                        )
                        const shouldShowOnlyPrimaryConnector =
                          isSingleEliminationLane && isLastRoundInLane && roundMatches.length > 1
                        const hasSingleIncomingPath = isSingleEliminationLane
                          ? incomingCount === 1
                          : incomingCount >= 1
                        const showIncomingConnector =
                          hasSingleIncomingPath &&
                          !isPlacementMatch &&
                          (!shouldShowOnlyPrimaryConnector || isPrimaryLastRoundIncomingTarget)
                        const showOutgoingConnector =
                          hasOutgoingEdge.has(match.id) && !isPlacementMatch
                        const showMergeVertical =
                          connectorMap.get(match.id)?.showMergeVertical === true
                        const verticalHeight = connectorMap.get(match.id)?.verticalHeight ?? 0

                        return (
                          <div
                            key={match.id}
                            className="absolute left-0 right-0"
                            style={{ top: `${matchTopById.get(match.id) ?? 0}px` }}
                          >
                            {renderBracketTreeMatchNode(match, {
                              displayMatchNumber: displayMatchNumberById.get(match.id) ?? null,
                              showIncomingConnector,
                              showOutgoingConnector,
                              showMergeVertical,
                              verticalHeight,
                            })}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardInset>
      </div>
    )
  }

  function renderFinalResultsStrip() {
    const rankTone: Record<1 | 2 | 3, string> = {
      1: 'border-[#c89f31]/60',
      2: 'border-[#9a9ab2]/60',
      3: 'border-[#c06a38]/60',
    }

    return (
      <CardInset className="border-white/10">
        <p className="mb-2 text-lg font-semibold uppercase tracking-[0.18em] text-white sm:text-xl">
          Final Results
        </p>
        <div className="grid gap-2 md:grid-cols-3">
          {eliminationPodium.map((entry) => {
            const label = entry.playerId
              ? (playerNameById.get(entry.playerId) ?? `Blader #${entry.playerId}`)
              : 'TBD'

            return (
              <div
                key={entry.rank}
                className={cn('rounded-sm border bg-black/25 px-3 py-2', rankTone[entry.rank])}
              >
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/58">
                  {entry.rank === 1 ? '1st' : entry.rank === 2 ? '2nd' : '3rd'}
                </p>
                <p className="truncate text-sm font-semibold text-white/88">{label}</p>
              </div>
            )
          })}
        </div>
      </CardInset>
    )
  }

  function renderEliminationBracketTab(options?: {
    eliminationMode?: EliminationMode
    roundItems?: TournamentRoundResource[]
    lanes?: TournamentDoubleEliminationLanes | null
  }) {
    const eliminationMode =
      options?.eliminationMode ?? (isSingleElimination ? 'single_elimination' : 'double_elimination')
    const roundItems = options?.roundItems ?? orderedRounds
    const lanes = options?.lanes ?? doubleEliminationLanes

    if (eliminationMode === 'single_elimination') {
      return (
        <div className="space-y-3">
          {renderFinalResultsStrip()}
          {renderEliminationRoundColumns(roundItems, { eliminationMode })}
        </div>
      )
    }

    return (
      <div className="space-y-3">
        {renderFinalResultsStrip()}
        {renderEliminationRoundColumns(lanes.winners, {
          eliminationMode,
          laneLabel: 'Winners Bracket',
        })}
        {renderEliminationRoundColumns(lanes.losers, {
          eliminationMode,
          laneLabel: 'Losers Bracket',
        })}
        {lanes.finals.length > 0
          ? renderEliminationRoundColumns(lanes.finals, {
              eliminationMode,
              laneLabel: 'Grand Finals',
            })
          : null}
      </div>
    )
  }

  function renderRoundCards(roundItems: TournamentRoundResource[]) {
    const roundGroups = new Map<number, TournamentRoundResource[]>()
    roundItems.forEach((round) => {
      const displayRoundNumber =
        isDoubleStage && round.group_number != null
          ? (doubleStageLocalRoundNumberByRoundId.get(round.id) ?? round.round_number)
          : round.round_number
      const existingRounds = roundGroups.get(displayRoundNumber) ?? []
      existingRounds.push(round)
      roundGroups.set(displayRoundNumber, existingRounds)
    })

    return (
      <div className="space-y-5">
        {Array.from(roundGroups.entries()).map(([roundNumber, roundsInGroup]) => {
          const bracketTypeLabels = Array.from(
            new Set(roundsInGroup.map((round) => formatLabelFromKey(round.bracket_type))),
          )
          const bracketSideLabels = Array.from(
            new Set(
              roundsInGroup
                .map((round) => (round.bracket ? formatLabelFromKey(round.bracket) : null))
                .filter((label): label is string => Boolean(label)),
            ),
          )

          return (
            <div key={roundNumber} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 py-1">
                <p className="text-lg font-semibold uppercase tracking-[0.18em] text-white sm:text-xl">
                  Round {roundNumber}
                </p>
                {bracketTypeLabels.map((label) => (
                  <Badge key={label}>{label}</Badge>
                ))}
                {bracketSideLabels.map((label) => (
                  <Badge key={label}>{label}</Badge>
                ))}
              </div>

              {roundsInGroup.map((round) => {
                const roundMatches = matchesGroupedByRound.get(round.id) ?? []

                return (
                  <CardInset key={round.id} className="border-white/10">
                    {round.group_number ? (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <Badge>Group {round.group_number}</Badge>
                      </div>
                    ) : null}

                    {roundMatches.length === 0 ? (
                      <p className="text-sm text-white/60">No matches assigned in this round yet.</p>
                    ) : (
                      <div className="grid gap-2 md:grid-cols-2">
                        {roundMatches.map((match) => renderMatchNode(match))}
                      </div>
                    )}
                  </CardInset>
                )
              })}
            </div>
          )
        })}
      </div>
    )
  }

  const hasNoBracketData = matches.length === 0 && rounds.length === 0

  if (hasNoBracketData && formatKey !== 'swiss') {
    return (
      <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
        Bracket data is not generated yet for this tournament.
      </CardInset>
    )
  }

  if (isEliminationFormat) {
    return renderEliminationBracketTab()
  }

  return (
    <div className="space-y-4">
      <CardInset className="border-bleyd-accent/15">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{typeLabel}</Badge>
            <Badge>Rounds: {configuredSwissTotalRounds ?? rounds.length}</Badge>
            <Badge>Matches: {matches.length}</Badge>
          </div>
          {showSwissRoundControl && swissRoundOptions.length > 0 ? (
            <div className="flex items-center gap-2">
              <select
                aria-label="Swiss round limit"
                value={draftSwissRounds ?? configuredSwissTotalRounds}
                onChange={(e) => setDraftSwissRounds(Number(e.target.value))}
                className="h-7 rounded-sm border border-white/14 bg-black/35 px-2 text-xs text-white outline-none transition focus-visible:border-bleyd-accent/70 focus-visible:ring-2 focus-visible:ring-bleyd-accent/30"
              >
                {swissRoundOptions.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
              <Button
                size="sm"
                onClick={() => draftSwissRounds !== null && onSaveSwissRounds(draftSwissRounds)}
                disabled={!canSaveSwissRounds}
              >
                {isSavingSwissRounds ? 'Saving…' : 'Save Limit'}
              </Button>
            </div>
          ) : null}
        </div>
        {saveSwissRoundsError ? (
          <p className="mt-1 text-xs text-[#f2b36f]" aria-live="polite">
            {saveSwissRoundsError}
          </p>
        ) : null}
      </CardInset>

      {showGenerateSwissRoundButton ? (
        <CardInset className="border-bleyd-accent/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-white/65">All matches in the current round are complete.</p>
            <button
              type="button"
              onClick={onGenerateSwissNextRound}
              disabled={isGeneratingSwissRound}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGeneratingSwissRound ? 'Generating…' : 'Generate Next Round'}
            </button>
          </div>
          {generateSwissRoundError ? (
            <p className="mt-1 text-xs text-[#f2b36f]" aria-live="polite">
              {generateSwissRoundError}
            </p>
          ) : null}
        </CardInset>
      ) : null}

      {showGenerateDoubleStageFinalsButton ? (
        <CardInset className="border-bleyd-accent/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-white/65">
              Group stage matches are complete. Extend rounds if needed, or start the final stage.
            </p>
            <button
              type="button"
              onClick={onGenerateDoubleStageFinals}
              disabled={isGeneratingDoubleStageFinals}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGeneratingDoubleStageFinals ? 'Starting…' : 'Start Final Stage'}
            </button>
          </div>
          {generateDoubleStageFinalsError ? (
            <p className="mt-1 text-xs text-[#f2b36f]" aria-live="polite">
              {generateDoubleStageFinalsError}
            </p>
          ) : null}
        </CardInset>
      ) : null}

      {hasNoBracketData ? (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          Bracket data is not generated yet for this tournament.
        </CardInset>
      ) : (
        <div className="space-y-4">
          {doubleStageGroupRounds.length > 0 ? renderRoundCards(doubleStageGroupRounds) : null}

          {hasDoubleStageEliminationFinals && doubleStageFinalsMode ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 py-1">
                <p className="text-lg font-semibold uppercase tracking-[0.18em] text-white sm:text-xl">
                  Finals Bracket
                </p>
                <Badge>{formatLabelFromKey(doubleStageFinalsMode)}</Badge>
              </div>
              {renderEliminationBracketTab({
                eliminationMode: doubleStageFinalsMode,
                roundItems: doubleStageFinalsRounds,
                lanes: doubleStageFinalsLanes,
              })}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
