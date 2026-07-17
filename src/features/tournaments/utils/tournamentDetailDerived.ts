import type {
  EliminationPodiumEntry,
  TournamentDoubleEliminationLanes,
  TournamentEliminationStandingsRow,
  TournamentMatchResource,
  TournamentPlayerResource,
  TournamentResource,
  TournamentRoundResource,
} from '../types/tournamentDetail'
import { formatLabelFromKey, normalizeFormatKey } from './tournamentDetail'

export function getTournamentFormatKey(
  tournament: TournamentResource | null,
  rounds: TournamentRoundResource[],
  matches: TournamentMatchResource[],
) {
  const explicitFormat = normalizeFormatKey(tournament?.format?.name)
  if (explicitFormat) {
    return explicitFormat
  }

  const typeFromRounds = rounds
    .map((item) => normalizeFormatKey(item.bracket_type))
    .find(Boolean)

  if (typeFromRounds) {
    return typeFromRounds
  }

  const typeFromMatches = matches
    .map((item) => normalizeFormatKey(item.round?.bracket_type))
    .find(Boolean)

  return typeFromMatches || ''
}

export function buildPlayerNameById(players: TournamentPlayerResource[]) {
  const mapping = new Map<number, string>()

  players.forEach((player) => {
    const label = getTournamentPlayerDisplayName(player, { includeGuestLabel: true })
    mapping.set(player.id, label)
  })

  return mapping
}

export function getTournamentPlayerDisplayName(
  player: TournamentPlayerResource,
  options: { includeGuestLabel?: boolean } = {},
) {
  const fallback = player.user_id ? `Blader #${player.user_id}` : `Blader #${player.id}`
  const name = player.display_name?.trim() || player.user?.blader_name?.trim() || fallback

  return player.is_guest && options.includeGuestLabel ? `${name} (Guest)` : name
}

export function buildMatchesGroupedByRound(matches: TournamentMatchResource[]) {
  const mapping = new Map<number, TournamentMatchResource[]>()

  matches.forEach((match) => {
    const roundId = match.round_id ?? match.round?.id ?? 0
    const bucket = mapping.get(roundId) ?? []
    bucket.push(match)
    mapping.set(roundId, bucket)
  })

  mapping.forEach((bucket) => {
    bucket.sort((a, b) => {
      const byMatchNumber =
        (a.match_number ?? Number.MAX_SAFE_INTEGER) - (b.match_number ?? Number.MAX_SAFE_INTEGER)
      if (byMatchNumber !== 0) {
        return byMatchNumber
      }

      return a.id - b.id
    })
  })

  return mapping
}

export function getOrderedRounds(rounds: TournamentRoundResource[]) {
  return [...rounds].sort((a, b) => {
    if (a.round_number !== b.round_number) {
      return a.round_number - b.round_number
    }

    return a.id - b.id
  })
}

export function buildDoubleStageLocalRoundNumberByRoundId(rounds: TournamentRoundResource[]) {
  const mapping = new Map<number, number>()
  const roundsByGroup = new Map<number, TournamentRoundResource[]>()

  rounds.forEach((round) => {
    if (round.group_number == null) {
      return
    }

    const bucket = roundsByGroup.get(round.group_number) ?? []
    bucket.push(round)
    roundsByGroup.set(round.group_number, bucket)
  })

  roundsByGroup.forEach((groupRounds) => {
    const orderedGroupRounds = [...groupRounds].sort((a, b) => {
      if (a.round_number !== b.round_number) {
        return a.round_number - b.round_number
      }

      return a.id - b.id
    })

    orderedGroupRounds.forEach((round, index) => {
      mapping.set(round.id, index + 1)
    })
  })

  return mapping
}

export function getDoubleEliminationLanes(
  orderedRounds: TournamentRoundResource[],
): TournamentDoubleEliminationLanes {
  const winners: TournamentRoundResource[] = []
  const losers: TournamentRoundResource[] = []
  const finals: TournamentRoundResource[] = []

  orderedRounds.forEach((round) => {
    if (round.group_name === 'Grand Finals') {
      finals.push(round)
      return
    }

    const side = normalizeFormatKey(round.bracket)
    if (side === 'upper') {
      winners.push(round)
      return
    }

    if (side === 'lower') {
      losers.push(round)
      return
    }

    finals.push(round)
  })

  return { winners, losers, finals }
}

export function getEliminationPodium(
  players: TournamentPlayerResource[],
  matches: TournamentMatchResource[],
  winnerPlayerId?: number | null,
  options?: {
    allowPlayerFinalRank?: boolean
  },
): EliminationPodiumEntry[] {
  const fallback: EliminationPodiumEntry[] = [
    { rank: 1, playerId: null },
    { rank: 2, playerId: null },
    { rank: 3, playerId: null },
  ]
  const allowPlayerFinalRank = options?.allowPlayerFinalRank ?? true

  const byFinalRank = allowPlayerFinalRank
    ? [...players]
        .filter((player) => player.final_rank && [1, 2, 3].includes(player.final_rank))
        .sort((a, b) => (a.final_rank ?? Number.MAX_SAFE_INTEGER) - (b.final_rank ?? Number.MAX_SAFE_INTEGER))
    : []

  if (byFinalRank.length > 0) {
    return fallback.map((entry) => ({
      ...entry,
      playerId: byFinalRank.find((player) => player.final_rank === entry.rank)?.id ?? null,
    }))
  }

  const finalCandidates = [...matches].filter((match) => !match.placement_match_for)
  finalCandidates.sort((a, b) => {
    const roundA = a.round?.round_number ?? 0
    const roundB = b.round?.round_number ?? 0
    if (roundA !== roundB) {
      return roundB - roundA
    }

    return b.id - a.id
  })

  const finalMatch = finalCandidates.find((match) => normalizeFormatKey(match.status) === 'completed') ?? null
  const championFromFinal = finalMatch?.winner_player_id ?? null
  const championPlayerId = winnerPlayerId ?? championFromFinal
  const runnerUpPlayerId =
    finalMatch && championFromFinal
      ? (finalMatch.participant1_id === championFromFinal
          ? finalMatch.participant2_id
          : finalMatch.participant1_id) ?? null
      : null

  const thirdPlaceMatch =
    matches.find(
      (match) =>
        match.placement_match_for === 3 &&
        normalizeFormatKey(match.status) === 'completed' &&
        match.winner_player_id,
    ) ?? null

  const latestCompletedLosersBracketMatch = [...matches]
    .filter(
      (match) =>
        !match.placement_match_for &&
        !match.is_bye &&
        normalizeFormatKey(match.status) === 'completed' &&
        normalizeFormatKey(match.round?.bracket) === 'lower' &&
        !!match.winner_player_id &&
        !!match.participant1_id &&
        !!match.participant2_id,
    )
    .sort((a, b) => {
      const roundA = a.round?.round_number ?? 0
      const roundB = b.round?.round_number ?? 0
      if (roundA !== roundB) {
        return roundB - roundA
      }

      const matchNumberA = a.match_number ?? 0
      const matchNumberB = b.match_number ?? 0
      if (matchNumberA !== matchNumberB) {
        return matchNumberB - matchNumberA
      }

      return b.id - a.id
    })[0] ?? null

  const thirdPlacePlayerId =
    thirdPlaceMatch?.winner_player_id ??
    (latestCompletedLosersBracketMatch?.winner_player_id
      ? latestCompletedLosersBracketMatch.participant1_id === latestCompletedLosersBracketMatch.winner_player_id
        ? latestCompletedLosersBracketMatch.participant2_id ?? null
        : latestCompletedLosersBracketMatch.participant1_id ?? null
      : null)

  return [
    { rank: 1, playerId: championPlayerId ?? null },
    { rank: 2, playerId: runnerUpPlayerId ?? null },
    { rank: 3, playerId: thirdPlacePlayerId ?? null },
  ]
}

export function getEliminationStandingsRows(
  players: TournamentPlayerResource[],
  eliminationPodium: EliminationPodiumEntry[],
  isEliminationFormat: boolean,
): TournamentEliminationStandingsRow[] {
  if (!isEliminationFormat) {
    return []
  }

  const inferredRankByPlayerId = new Map<number, number>()
  eliminationPodium.forEach((entry) => {
    if (entry.playerId) {
      inferredRankByPlayerId.set(entry.playerId, entry.rank)
    }
  })

  const rows = players.map((player) => {
    const scoreValue =
      typeof player.score === 'number'
        ? player.score
        : typeof player.score === 'string'
          ? Number.parseFloat(player.score)
          : Number.NaN

    return {
      id: player.id,
      rank: player.final_rank ?? inferredRankByPlayerId.get(player.id) ?? null,
      name: getTournamentPlayerDisplayName(player, { includeGuestLabel: true }),
      record: `${player.wins ?? 0}-${player.losses ?? 0}-${player.draws ?? 0}`,
      wins: player.wins ?? 0,
      losses: player.losses ?? 0,
      draws: player.draws ?? 0,
      scoreLabel: player.score ?? '-',
      scoreValue: Number.isNaN(scoreValue) ? null : scoreValue,
      status: formatLabelFromKey(player.status),
      seed: player.seed ?? null,
      checkedInAt: player.checked_in_at ?? null,
    }
  })

  rows.sort((a, b) => {
    const rankA = a.rank ?? Number.MAX_SAFE_INTEGER
    const rankB = b.rank ?? Number.MAX_SAFE_INTEGER
    if (rankA !== rankB) {
      return rankA - rankB
    }

    if (a.wins !== b.wins) {
      return b.wins - a.wins
    }

    if (a.losses !== b.losses) {
      return a.losses - b.losses
    }

    if (a.draws !== b.draws) {
      return b.draws - a.draws
    }

    if ((a.scoreValue ?? Number.NEGATIVE_INFINITY) !== (b.scoreValue ?? Number.NEGATIVE_INFINITY)) {
      return (b.scoreValue ?? Number.NEGATIVE_INFINITY) - (a.scoreValue ?? Number.NEGATIVE_INFINITY)
    }

    const seedA = a.seed ?? Number.MAX_SAFE_INTEGER
    const seedB = b.seed ?? Number.MAX_SAFE_INTEGER
    if (seedA !== seedB) {
      return seedA - seedB
    }

    return a.id - b.id
  })

  return rows
}
