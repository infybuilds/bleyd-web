import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CalendarDays, Play, SquarePen, Trash2, Trophy, UserRound, X } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { routePaths } from '../routes/route-paths'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { getAccountOwnerUserId } from '../features/auth/policies/authPolicy'
import { apiRequest } from '../services/http/client'
import { useAppSelector } from '../store/hooks'
import { cn } from '../utils/cn'
import { resolveApiErrorMessage } from '../utils/resolve-api-error-message'

type DetailTab = 'bracket' | 'standings' | 'stations' | 'players' | 'confirmations'

type DataEnvelope<T> = {
  data: T
}

type TournamentResource = {
  id: number | string
  organizer_user_id?: number | null
  winner_player_id?: number | null
  slug?: string | null
  title?: string | null
  status?: string | null
  starts_at?: string | null
  ends_at?: string | null
  players_count?: number | null
  format?: {
    id?: number | null
    name?: string | null
  } | null
  type?: {
    id?: number | null
    name?: string | null
  } | null
  registration?: {
    require_check_in?: boolean
    check_in_admin_only?: boolean
    check_in_duration?: number | null
  } | null
  viewer_player?: {
    id?: number | null
    status?: string | null
    checked_in_at?: string | null
  } | null
  viewer_can_open?: boolean | null
  viewer_requires_check_in?: boolean | null
  viewer_waiting_for_admin_check_in?: boolean | null
}

type TournamentRoundResource = {
  id: number
  round_number: number
  group_name?: string | null
  bracket?: 'upper' | 'lower' | null
  bracket_type?: string | null
  group_number?: number | null
  matches_count?: number | null
}

type TournamentMatchParticipant = {
  id: number
  user_id?: number | null
  status?: string | null
}

type TournamentMatchResource = {
  id: number
  round_id?: number | null
  station_id?: number | null
  participant1_id?: number | null
  participant2_id?: number | null
  winner_player_id?: number | null
  result?: 'p1' | 'p2' | 'draw' | 'bye' | null
  participant1_score?: number | null
  participant2_score?: number | null
  next_match_id?: number | null
  loser_next_match_id?: number | null
  match_number?: number | null
  placement_match_for?: number | null
  is_bye?: boolean
  status?: 'pending' | 'ongoing' | 'completed' | null
  scheduled_at?: string | null
  finished_at?: string | null
  round?: {
    id: number
    round_number?: number | null
    bracket?: 'upper' | 'lower' | null
    bracket_type?: string | null
    group_number?: number | null
  } | null
  station?: {
    id: number
    name?: string | null
    is_active?: boolean
  } | null
  participant1?: TournamentMatchParticipant | null
  participant2?: TournamentMatchParticipant | null
}

type MatchReportResult = 'p1' | 'p2' | 'draw' | 'bye'
type MatchModalTab = 'details' | 'report'

type EliminationPodiumEntry = {
  rank: 1 | 2 | 3
  playerId: number | null
}

type TournamentStationResource = {
  id: number
  name?: string | null
  is_active?: boolean
}

type TournamentPlayerResource = {
  id: number
  user_id?: number | null
  seed?: number | null
  status?: string | null
  wins?: number | null
  losses?: number | null
  draws?: number | null
  score?: number | string | null
  group_number?: number | null
  final_rank?: number | null
  checked_in_at?: string | null
  user?: {
    id: number
    blader_name?: string | null
  } | null
}

type TournamentStandingsResponse = {
  tournament_id: number
  mode?: string | null
  columns?: string[]
  scoring?: Record<string, unknown>
  ranking_mode?: string | null
  standings?: Array<Record<string, unknown>>
}

type TournamentStartResponse = {
  tournament?: TournamentResource
  rounds?: TournamentRoundResource[]
  matches?: TournamentMatchResource[]
  meta?: Record<string, unknown>
}

type TournamentJoinResponse = {
  id: number
  status?: string | null
}

type TournamentPlayerCheckInResponse = {
  id: number
  status?: string | null
  checked_in_at?: string | null
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatScheduleRange(start?: string | null, end?: string | null) {
  if (!start && !end) {
    return 'TBA'
  }

  if (start && !end) {
    return formatDateTime(start)
  }

  if (!start && end) {
    return `Ends ${formatDateTime(end)}`
  }

  return `${formatDateTime(start)} to ${formatDateTime(end)}`
}

function formatTimeOnly(value?: string | Date | null) {
  if (!value) {
    return 'TBA'
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function normalizeFormatKey(raw?: string | null) {
  if (!raw) {
    return ''
  }

  return raw
    .toLowerCase()
    .trim()
    .replace(/[-\s]+/g, '_')
}

function formatLabelFromKey(raw?: string | null) {
  const key = normalizeFormatKey(raw)
  if (!key) {
    return 'Unknown'
  }

  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ')
}

function parseScore(value: string) {
  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const parsed = Number.parseInt(trimmed, 10)
  if (Number.isNaN(parsed) || parsed < 0) {
    return null
  }

  return parsed
}

export function TournamentDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>()
  const authSession = useAppSelector((state) => state.auth)
  const accountOwnerUserId = getAccountOwnerUserId(authSession, { requireAccountProfile: true })
  const [activeTab, setActiveTab] = useState<DetailTab>('bracket')
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStandings, setIsLoadingStandings] = useState(false)
  const [isStartingTournament, setIsStartingTournament] = useState(false)
  const [isRegisteringTournament, setIsRegisteringTournament] = useState(false)
  const [isCheckingInTournament, setIsCheckingInTournament] = useState(false)
  const [confirmingPlayerId, setConfirmingPlayerId] = useState<number | null>(null)
  const [deleteTargetPlayer, setDeleteTargetPlayer] = useState<TournamentPlayerResource | null>(null)
  const [isDeletingPlayer, setIsDeletingPlayer] = useState(false)
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [standingsErrorMessage, setStandingsErrorMessage] = useState<string | null>(null)
  const [startErrorMessage, setStartErrorMessage] = useState<string | null>(null)
  const [registerErrorMessage, setRegisterErrorMessage] = useState<string | null>(null)
  const [confirmErrorMessage, setConfirmErrorMessage] = useState<string | null>(null)
  const [tournament, setTournament] = useState<TournamentResource | null>(null)
  const [rounds, setRounds] = useState<TournamentRoundResource[]>([])
  const [matches, setMatches] = useState<TournamentMatchResource[]>([])
  const [stations, setStations] = useState<TournamentStationResource[]>([])
  const [players, setPlayers] = useState<TournamentPlayerResource[]>([])
  const [standings, setStandings] = useState<TournamentStandingsResponse | null>(null)
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null)
  const [matchModalTab, setMatchModalTab] = useState<MatchModalTab>('report')
  const [reportResult, setReportResult] = useState<Extract<MatchReportResult, 'p1' | 'p2'>>('p1')
  const [reportWinnerId, setReportWinnerId] = useState<number | null>(null)
  const [participant1ScoreInput, setParticipant1ScoreInput] = useState('')
  const [participant2ScoreInput, setParticipant2ScoreInput] = useState('')
  const [reportErrorMessage, setReportErrorMessage] = useState<string | null>(null)
  const [reportingMatchId, setReportingMatchId] = useState<number | null>(null)
  const [isGeneratingSwissRound, setIsGeneratingSwissRound] = useState(false)
  const [generateSwissRoundError, setGenerateSwissRoundError] = useState<string | null>(null)
  const [isGeneratingDoubleStageFinals, setIsGeneratingDoubleStageFinals] = useState(false)
  const [generateDoubleStageFinalsError, setGenerateDoubleStageFinalsError] = useState<string | null>(null)
  const [assigningMatchToStation, setAssigningMatchToStation] = useState<number | null>(null)
  const [stationAssignErrors, setStationAssignErrors] = useState<Record<number, string>>({})
  const [isRandomizingSeeds, setIsRandomizingSeeds] = useState(false)
  const [randomizeSeedsError, setRandomizeSeedsError] = useState<string | null>(null)

  useEffect(() => {
    if (!idOrSlug) {
      setErrorMessage('Tournament ID is missing.')
      setIsLoading(false)
      return
    }

    const controller = new AbortController()

    void (async () => {
      setIsLoading(true)
      setErrorMessage(null)
      setStandings(null)
      setStandingsErrorMessage(null)
      setRegisterErrorMessage(null)
      setConfirmErrorMessage(null)

      try {
        const tournamentResponse = await apiRequest<DataEnvelope<TournamentResource>>(
          `/tournaments/${idOrSlug}`,
          {
            signal: controller.signal,
            token: authSession.token,
          },
        )

        const nextTournament = tournamentResponse.data
        setTournament(nextTournament)

        const [roundsResponse, matchesResponse, stationsResponse, playersResponse] =
          await Promise.all([
            apiRequest<DataEnvelope<TournamentRoundResource[]>>(
              `/tournaments/${idOrSlug}/rounds?per_page=100`,
              {
                signal: controller.signal,
                token: authSession.token,
              },
            ),
            apiRequest<DataEnvelope<TournamentMatchResource[]>>(
              `/tournaments/${idOrSlug}/matches?per_page=300`,
              {
                signal: controller.signal,
                token: authSession.token,
              },
            ),
            apiRequest<DataEnvelope<TournamentStationResource[]>>(
              `/tournaments/${idOrSlug}/stations?per_page=100`,
              {
                signal: controller.signal,
                token: authSession.token,
              },
            ),
            apiRequest<DataEnvelope<TournamentPlayerResource[]>>(
              `/tournaments/${idOrSlug}/players?per_page=300`,
              {
                signal: controller.signal,
                token: authSession.token,
              },
            ),
          ])

        setRounds(roundsResponse.data ?? [])
        setMatches(matchesResponse.data ?? [])
        setStations(stationsResponse.data ?? [])
        setPlayers(playersResponse.data ?? [])
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        setErrorMessage(resolveApiErrorMessage(error))
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      controller.abort()
    }
  }, [accountOwnerUserId, authSession.isAuthenticated, authSession.token, idOrSlug, reloadKey])

  const formatKey = useMemo(() => {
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
  }, [matches, rounds, tournament?.format?.name])

  const canLoadStandings = formatKey === 'swiss' || formatKey === 'round_robin'
  const viewerPlayerStatusKey = normalizeFormatKey(tournament?.viewer_player?.status)
  const viewerPlayerCheckedInAt = tournament?.viewer_player?.checked_in_at ?? null
  const requiresCheckIn = tournament?.registration?.require_check_in === true
  const checkInDurationMinutes = tournament?.registration?.check_in_duration ?? null
  const checkInAdminOnly = tournament?.registration?.check_in_admin_only === true
  const tournamentStartsAtDate = useMemo(() => {
    if (!tournament?.starts_at) {
      return null
    }

    const parsed = new Date(tournament.starts_at)
    if (Number.isNaN(parsed.getTime())) {
      return null
    }

    return parsed
  }, [tournament?.starts_at])
  const checkInOpensAtDate = useMemo(() => {
    if (!requiresCheckIn || !tournamentStartsAtDate || !checkInDurationMinutes || checkInDurationMinutes < 1) {
      return null
    }

    return new Date(tournamentStartsAtDate.getTime() - checkInDurationMinutes * 60 * 1000)
  }, [checkInDurationMinutes, requiresCheckIn, tournamentStartsAtDate])
  const hasCheckInWindowOpened = checkInOpensAtDate ? new Date() >= checkInOpensAtDate : true
  const hasTournamentStarted = tournamentStartsAtDate ? new Date() >= tournamentStartsAtDate : false
  const checkInOpensAtLabel = checkInOpensAtDate ? formatTimeOnly(checkInOpensAtDate) : null
  const viewerRequiresCheckInFromApi =
    typeof tournament?.viewer_requires_check_in === 'boolean'
      ? tournament.viewer_requires_check_in
      : null
  const viewerWaitingForAdminCheckInFromApi =
    typeof tournament?.viewer_waiting_for_admin_check_in === 'boolean'
      ? tournament.viewer_waiting_for_admin_check_in
      : null
  const isOrganizerOwner = Boolean(
    authSession.isAuthenticated &&
      accountOwnerUserId &&
      tournament?.organizer_user_id &&
      accountOwnerUserId === tournament.organizer_user_id,
  )
  const canViewTournamentData = Boolean(
    authSession.isAuthenticated || authSession.capabilities.can_access_admin_panel,
  )
  const tournamentStatusKey = normalizeFormatKey(tournament?.status)
  const isTournamentHistorical =
    tournamentStatusKey === 'completed' || tournamentStatusKey === 'cancelled'
  const inferredWaitingForConfirmation =
    !isOrganizerOwner &&
    checkInAdminOnly &&
    (viewerPlayerStatusKey === 'pending' ||
      (viewerPlayerStatusKey === 'active' && requiresCheckIn && !viewerPlayerCheckedInAt))
  const isWaitingForConfirmation =
    viewerWaitingForAdminCheckInFromApi ?? inferredWaitingForConfirmation
  const inferredRequiresCheckIn =
    !isOrganizerOwner &&
    requiresCheckIn &&
    !viewerPlayerCheckedInAt &&
    (viewerPlayerStatusKey === 'pending' || viewerPlayerStatusKey === 'active')
  const requiresViewerCheckIn = viewerRequiresCheckInFromApi ?? inferredRequiresCheckIn
  const canSelfCheckIn = Boolean(
    authSession.isAuthenticated &&
      authSession.token &&
      !isOrganizerOwner &&
      tournament?.viewer_player?.id &&
      requiresViewerCheckIn &&
      !isWaitingForConfirmation,
  )
  const canSelfCheckInNow = canSelfCheckIn && hasCheckInWindowOpened && !hasTournamentStarted
  const canRegisterToTournament = Boolean(
    authSession.isAuthenticated &&
      authSession.capabilities.can_access_member_surface &&
      !isOrganizerOwner &&
      !tournament?.viewer_player?.id &&
      !hasTournamentStarted &&
      tournamentStatusKey !== 'ongoing' &&
      !isTournamentHistorical,
  )
  const viewerAccessMessage = useMemo(() => {
    if (isOrganizerOwner) {
      return null
    }

    if (isWaitingForConfirmation) {
      return viewerPlayerStatusKey === 'pending'
        ? 'Your registration is pending organizer confirmation.'
        : !hasCheckInWindowOpened && checkInOpensAtLabel
          ? `Registration accepted. Opens @ ${checkInOpensAtLabel} for check-in.`
          : 'Registration accepted. Waiting for organizer check-in confirmation.'
    }

    if (canSelfCheckIn) {
      return !hasCheckInWindowOpened && checkInOpensAtLabel
        ? `Check-in opens at ${checkInOpensAtLabel}. You can review tournament details while you wait.`
        : hasTournamentStarted
          ? 'Check-in is closed for participation, but tournament details remain available in read-only mode.'
          : 'Check in when ready. Tournament details are already available in read-only mode.'
    }

    if (tournament?.viewer_player?.id && requiresViewerCheckIn) {
      return 'Check-in is still required for participation. Tournament details remain available in read-only mode.'
    }

    if (canRegisterToTournament) {
      return 'Tournament details are open for viewing. Register if you want to participate.'
    }

    if (!tournament?.viewer_player?.id) {
      if (isTournamentHistorical) {
        return 'This tournament is finished. Details remain available in read-only mode.'
      }

      if (tournamentStatusKey === 'ongoing' || hasTournamentStarted) {
        return 'Registration is closed because this tournament has already started. Details remain available in read-only mode.'
      }
    }

    return null
  }, [
    canRegisterToTournament,
    canSelfCheckIn,
    checkInOpensAtLabel,
    hasCheckInWindowOpened,
    hasTournamentStarted,
    isOrganizerOwner,
    isTournamentHistorical,
    isWaitingForConfirmation,
    requiresViewerCheckIn,
    tournament?.viewer_player?.id,
    tournamentStatusKey,
    viewerPlayerStatusKey,
  ])
  const showViewerAccessCard = Boolean(
    viewerAccessMessage ||
      canSelfCheckIn ||
      canRegisterToTournament ||
      (authSession.capabilities.can_access_admin_panel && !isOrganizerOwner && !tournament?.viewer_player?.id),
  )

  useEffect(() => {
    if (!idOrSlug || !canViewTournamentData || !canLoadStandings || standings || isLoading) {
      return
    }

    const controller = new AbortController()
    setIsLoadingStandings(true)
    setStandingsErrorMessage(null)

    void (async () => {
      try {
        const response = await apiRequest<DataEnvelope<TournamentStandingsResponse>>(
          `/tournaments/${idOrSlug}/standings`,
          {
            signal: controller.signal,
            token: authSession.token,
          },
        )

        setStandings(response.data)
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        setStandingsErrorMessage(resolveApiErrorMessage(error))
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingStandings(false)
        }
      }
    })()

    return () => {
      controller.abort()
    }
  }, [authSession.token, canLoadStandings, canViewTournamentData, idOrSlug, isLoading, standings])

  const playerNameById = useMemo(() => {
    const mapping = new Map<number, string>()

    players.forEach((player) => {
      const fallback = player.user_id ? `Player #${player.user_id}` : `Player #${player.id}`
      const label = player.user?.blader_name || fallback
      mapping.set(player.id, label)
    })

    return mapping
  }, [players])

  const matchesGroupedByRound = useMemo(() => {
    const mapping = new Map<number, TournamentMatchResource[]>()

    matches.forEach((match) => {
      const roundId = match.round_id ?? match.round?.id ?? 0
      const bucket = mapping.get(roundId) ?? []
      bucket.push(match)
      mapping.set(roundId, bucket)
    })

    mapping.forEach((bucket) => {
      bucket.sort((a, b) => {
        const byMatchNumber = (a.match_number ?? Number.MAX_SAFE_INTEGER) - (b.match_number ?? Number.MAX_SAFE_INTEGER)
        if (byMatchNumber !== 0) {
          return byMatchNumber
        }

        return a.id - b.id
      })
    })

    return mapping
  }, [matches])

  const orderedRounds = useMemo(() => {
    return [...rounds].sort((a, b) => {
      if (a.round_number !== b.round_number) {
        return a.round_number - b.round_number
      }

      return a.id - b.id
    })
  }, [rounds])

  const isSingleElimination = formatKey === 'single_elimination'
  const isDoubleElimination = formatKey === 'double_elimination'
  const isEliminationFormat = isSingleElimination || isDoubleElimination

  const selectedMatch = useMemo(() => {
    if (!selectedMatchId) {
      return null
    }

    return matches.find((entry) => entry.id === selectedMatchId) ?? null
  }, [matches, selectedMatchId])

  const doubleEliminationLanes = useMemo(() => {
    const winners: TournamentRoundResource[] = []
    const losers: TournamentRoundResource[] = []
    const finals: TournamentRoundResource[] = []

    orderedRounds.forEach((round) => {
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
  }, [orderedRounds])

  const eliminationPodium = useMemo<EliminationPodiumEntry[]>(() => {
    const fallback: EliminationPodiumEntry[] = [
      { rank: 1, playerId: null },
      { rank: 2, playerId: null },
      { rank: 3, playerId: null },
    ]

    const byFinalRank = [...players]
      .filter((player) => player.final_rank && [1, 2, 3].includes(player.final_rank))
      .sort((a, b) => (a.final_rank ?? Number.MAX_SAFE_INTEGER) - (b.final_rank ?? Number.MAX_SAFE_INTEGER))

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
    const championPlayerId = tournament?.winner_player_id ?? championFromFinal
    const runnerUpPlayerId =
      finalMatch && championFromFinal
        ? (finalMatch.participant1_id === championFromFinal
            ? finalMatch.participant2_id
            : finalMatch.participant1_id) ?? null
        : null

    const thirdPlaceMatch =
      matches.find(
        (match) =>
          match.placement_match_for === 3 && normalizeFormatKey(match.status) === 'completed' && match.winner_player_id,
      ) ?? null

    return [
      { rank: 1, playerId: championPlayerId ?? null },
      { rank: 2, playerId: runnerUpPlayerId ?? null },
      { rank: 3, playerId: thirdPlaceMatch?.winner_player_id ?? null },
    ]
  }, [matches, players, tournament?.winner_player_id])

  const eliminationStandingsRows = useMemo(() => {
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
        name: player.user?.blader_name || `Player #${player.user_id ?? player.id}`,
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
  }, [eliminationPodium, isEliminationFormat, players])

  const playersCount = tournament?.players_count ?? players.length
  const typeLabel = formatLabelFromKey(tournament?.format?.name || formatKey)
  const statusLabel = tournament?.status ? formatLabelFromKey(tournament.status) : 'Draft'
  const isTournamentOngoing = tournamentStatusKey === 'ongoing'
  const canStartTournament = Boolean(
    isOrganizerOwner &&
      authSession.token &&
      !isTournamentOngoing &&
      normalizeFormatKey(tournament?.status) !== 'completed' &&
      normalizeFormatKey(tournament?.status) !== 'cancelled',
  )

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'bracket', label: 'Bracket' },
    { id: 'standings', label: 'Standings' },
    { id: 'stations', label: 'Stations' },
    { id: 'players', label: 'Players' },
  ]

  if (isOrganizerOwner) {
    tabs.push({ id: 'confirmations', label: 'Confirmations' })
  }

  useEffect(() => {
    if (activeTab === 'confirmations' && !isOrganizerOwner) {
      setActiveTab('bracket')
    }
  }, [activeTab, isOrganizerOwner])

  useEffect(() => {
    if (!selectedMatchId) {
      return
    }

    const stillExists = matches.some((match) => match.id === selectedMatchId)
    if (!stillExists) {
      setSelectedMatchId(null)
      setReportErrorMessage(null)
    }
  }, [matches, selectedMatchId])

  function resolveMatchParticipantName(match: TournamentMatchResource, side: 1 | 2) {
    const participantId = side === 1 ? match.participant1_id : match.participant2_id
    if (!participantId) {
      return side === 1 ? 'TBD (P1)' : 'TBD (P2)'
    }

    return playerNameById.get(participantId) ?? `Player #${participantId}`
  }

  function resolveMatchStatusKey(match: TournamentMatchResource) {
    const apiStatus = normalizeFormatKey(match.status)
    const hasWinner = Boolean(match.winner_player_id)
    const hasResult = Boolean(match.result)
    const hasFinishedAt = Boolean(match.finished_at)
    const hasScores =
      match.participant1_score !== null &&
      match.participant1_score !== undefined &&
      match.participant2_score !== null &&
      match.participant2_score !== undefined

    if (hasWinner || hasResult || hasFinishedAt || hasScores) {
      return 'completed'
    }

    if (apiStatus) {
      return apiStatus
    }

    return 'pending'
  }

  function canEditMatch(match: TournamentMatchResource) {
    if (!isOrganizerOwner || !isTournamentOngoing) {
      return false
    }

    if (!match.participant1_id || !match.participant2_id) {
      return false
    }

    return true
  }

  function openMatchReportModal(match: TournamentMatchResource) {
    const participant1Id = match.participant1_id ?? null
    const participant2Id = match.participant2_id ?? null
    const winnerId = match.winner_player_id ?? participant1Id ?? participant2Id
    const nextResult: Extract<MatchReportResult, 'p1' | 'p2'> =
      winnerId && participant2Id && winnerId === participant2Id ? 'p2' : 'p1'

    setSelectedMatchId(match.id)
    setMatchModalTab('report')
    setReportResult(nextResult)
    setReportWinnerId(winnerId)
    setParticipant1ScoreInput(
      match.participant1_score === null || match.participant1_score === undefined
        ? ''
        : String(match.participant1_score),
    )
    setParticipant2ScoreInput(
      match.participant2_score === null || match.participant2_score === undefined
        ? ''
        : String(match.participant2_score),
    )
    setReportErrorMessage(null)
  }

  function closeMatchReportModal() {
    if (reportingMatchId !== null) {
      return
    }

    setSelectedMatchId(null)
    setReportErrorMessage(null)
  }

  async function handleReportMatchResult() {
    if (!idOrSlug || !authSession.token || !selectedMatch || reportingMatchId !== null) {
      return
    }

    const participant1Score = parseScore(participant1ScoreInput)
    const participant2Score = parseScore(participant2ScoreInput)
    if (participant1Score === null || participant2Score === null) {
      setReportErrorMessage('Enter valid non-negative scores for both participants.')
      return
    }

    const expectedWinnerPlayerId =
      reportResult === 'p1' ? selectedMatch.participant1_id ?? null : selectedMatch.participant2_id ?? null
    const winnerPlayerId = reportWinnerId
    if (!winnerPlayerId || !expectedWinnerPlayerId || winnerPlayerId !== expectedWinnerPlayerId) {
      setReportErrorMessage('Winner could not be resolved for this match.')
      return
    }

    setReportingMatchId(selectedMatch.id)
    setReportErrorMessage(null)

    try {
      const response = await apiRequest<DataEnvelope<TournamentMatchResource>>(
        `/tournaments/${idOrSlug}/matches/${selectedMatch.id}/report-result`,
        {
          method: 'POST',
          token: authSession.token,
          body: {
            result: reportResult,
            winner_player_id: winnerPlayerId,
            participant1_score: participant1Score,
            participant2_score: participant2Score,
          },
        },
      )

      const updatedMatch = response.data
      setMatches((current) =>
        current.map((match) => (match.id === updatedMatch.id ? { ...match, ...updatedMatch } : match)),
      )

      const [matchesResponse, playersResponse] = await Promise.all([
        apiRequest<DataEnvelope<TournamentMatchResource[]>>(`/tournaments/${idOrSlug}/matches?per_page=300`, {
          token: authSession.token,
        }),
        apiRequest<DataEnvelope<TournamentPlayerResource[]>>(`/tournaments/${idOrSlug}/players?per_page=300`, {
          token: authSession.token,
        }),
      ])

      setMatches(matchesResponse.data ?? [])
      setPlayers(playersResponse.data ?? [])
      setSelectedMatchId(null)
    } catch (error) {
      setReportErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setReportingMatchId(null)
    }
  }

  function renderMatchNode(match: TournamentMatchResource) {
    const winnerId = match.winner_player_id ?? null
    const p1Id = match.participant1_id ?? null
    const p2Id = match.participant2_id ?? null
    const p1IsWinner = winnerId !== null && p1Id === winnerId
    const p2IsWinner = winnerId !== null && p2Id === winnerId
    const canEdit = canEditMatch(match)
    const isReportingThisMatch = reportingMatchId === match.id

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
            <Badge>{isReportingThisMatch ? 'Saving' : formatLabelFromKey(resolveMatchStatusKey(match))}</Badge>
            {canEdit ? (
              <button
                type="button"
                onClick={() => openMatchReportModal(match)}
                disabled={reportingMatchId !== null}
                className="inline-flex size-6 items-center justify-center rounded-sm border border-white/20 bg-black/25 text-white/70 transition hover:border-bleyd-accent/70 hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label={`Edit result for match ${match.match_number ?? match.id}`}
              >
                <SquarePen className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className={cn('flex items-center justify-between gap-2 rounded-[3px] bg-black/35 px-2 py-1', p1IsWinner && 'ring-1 ring-bleyd-accent/45')}>
          <p className={cn('truncate text-xs text-white/82', p1IsWinner && 'text-bleyd-accent')}>
            {resolveMatchParticipantName(match, 1)}
          </p>
          <p className="text-xs font-semibold text-white/85">
            {match.participant1_score ?? '-'}
          </p>
        </div>
        <div className={cn('mt-1 flex items-center justify-between gap-2 rounded-[3px] bg-black/35 px-2 py-1', p2IsWinner && 'ring-1 ring-bleyd-accent/45')}>
          <p className={cn('truncate text-xs text-white/82', p2IsWinner && 'text-bleyd-accent')}>
            {resolveMatchParticipantName(match, 2)}
          </p>
          <p className="text-xs font-semibold text-white/85">
            {match.participant2_score ?? '-'}
          </p>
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
    const canEdit = canEditMatch(match)
    const isReportingThisMatch = reportingMatchId === match.id

    function renderBracketPlayerRow(row: {
      seedLabel: string
      name: string
      isWinner: boolean
      isEmpty?: boolean
      score: string
    }) {
      const rowIsEmpty = row.isEmpty === true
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
                rowIsEmpty && 'text-white/0',
              )}
            >
              {rowIsEmpty ? 'BYE' : row.name}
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

    const p1SeedLabel = p1Id ? String(players.find((player) => player.id === p1Id)?.seed ?? '') : ''
    const p2SeedLabel = p2Id ? String(players.find((player) => player.id === p2Id)?.seed ?? '') : ''
    const p1Name = p1Id ? resolveMatchParticipantName(match, 1) : 'TBD'
    const p2Name = p2Id ? resolveMatchParticipantName(match, 2) : (match.is_bye ? '' : 'TBD')
    const p1Score = match.participant1_score === null || match.participant1_score === undefined ? '-' : String(match.participant1_score)
    const p2Score = match.participant2_score === null || match.participant2_score === undefined ? '-' : String(match.participant2_score)

    const resolvedDisplayMatchNumber = options.displayMatchNumber ?? match.match_number ?? match.id

    return (
      <div className="relative h-[60px]">
        <span className="absolute -left-3 top-1/2 -translate-y-1/2 font-mono text-[13px] leading-none text-white/65">
          {resolvedDisplayMatchNumber}
        </span>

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
            onClick={() => openMatchReportModal(match)}
            disabled={reportingMatchId !== null}
            className="absolute right-1 top-1/2 z-20 inline-flex size-4 -translate-y-1/2 items-center justify-center rounded-sm border border-white/20 bg-black/40 text-white/72 transition hover:border-bleyd-accent/70 hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={`Edit result for match ${resolvedDisplayMatchNumber}`}
          >
            <SquarePen className="size-2.5" aria-hidden="true" />
          </button>
        ) : null}

        {isReportingThisMatch ? (
          <span className="absolute right-0 top-[calc(100%+2px)] text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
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

  function renderEliminationRoundColumns(roundItems: TournamentRoundResource[], laneLabel?: string) {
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
    const isPrimarySingleEliminationLane = isSingleElimination && !laneLabel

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
            return (a.placement_match_for ?? Number.MAX_SAFE_INTEGER) - (b.placement_match_for ?? Number.MAX_SAFE_INTEGER)
          }
        }

        const byMatchNumber = (a.match_number ?? Number.MAX_SAFE_INTEGER) - (b.match_number ?? Number.MAX_SAFE_INTEGER)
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
        const rawTargets = isSingleElimination
          ? [match.next_match_id]
          : [match.next_match_id, match.loser_next_match_id]

        const targets = rawTargets.filter(
          (targetId): targetId is number =>
            typeof targetId === 'number' &&
            targetId > 0 &&
            visibleMatchIds.has(targetId) &&
            !(
              isSingleElimination &&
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

    const connectorMap = new Map<number, { showMergeVertical: boolean }>()
    const incomingCountByMatch = new Map<number, number>()
    groupedByTargetMatch.forEach((bucket, targetMatchId) => {
      const orderedBucket = [...bucket].sort((a, b) => (a.match_number ?? a.id) - (b.match_number ?? b.id))
      incomingCountByMatch.set(targetMatchId, orderedBucket.length)
      orderedBucket.forEach((match, index) => {
        connectorMap.set(match.id, { showMergeVertical: index === 0 && orderedBucket.length > 1 })
      })
    })

    return (
      <CardInset className="border-white/10">
        {laneLabel ? (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/78">
            {laneLabel}
          </p>
        ) : null}
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full items-start gap-12 pl-4">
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
              const roundGapPx = Math.max(
                baseGapPx,
                (matchHeightPx + baseGapPx) * (Math.pow(2, roundIndex) - 1) + baseGapPx,
              )
              const roundPaddingTopPx =
                roundIndex === 0 ? 0 : ((matchHeightPx + baseGapPx) * (Math.pow(2, roundIndex) - 1)) / 2
              const isLastRoundInLane = roundIndex === roundItems.length - 1
              const primaryLastRoundIncomingTargetId =
                isSingleElimination && isLastRoundInLane && roundMatches.length > 1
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
                <div key={round.id} className="w-[220px] shrink-0">
                  <div className="mb-2 px-2 py-1 text-center">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/72">
                      {roundLabel}
                    </p>
                  </div>
                  <div
                    className="flex flex-col"
                    style={{
                      paddingTop: `${roundPaddingTopPx}px`,
                      gap: `${roundGapPx}px`,
                    }}
                  >
                    {roundMatches.length === 0 ? (
                      <div className="rounded-sm border border-white/10 bg-black/20 px-2 py-4 text-center text-xs text-white/50">
                        Waiting for matches
                      </div>
                    ) : (
                      roundMatches.map((match) => {
                        const incomingCount = incomingCountByMatch.get(match.id) ?? 0
                        const isPlacementMatch = isSingleElimination && Boolean(match.placement_match_for)
                        const isPrimaryLastRoundIncomingTarget = Boolean(
                          primaryLastRoundIncomingTargetId &&
                            match.id === primaryLastRoundIncomingTargetId &&
                            isSingleElimination &&
                            isLastRoundInLane &&
                            roundMatches.length > 1,
                        )
                        const shouldShowOnlyPrimaryConnector =
                          isSingleElimination && isLastRoundInLane && roundMatches.length > 1
                        const hasSingleIncomingPath = isSingleElimination
                          ? incomingCount === 1
                          : incomingCount >= 1
                        const showIncomingConnector =
                          hasSingleIncomingPath &&
                          !isPlacementMatch &&
                          (!shouldShowOnlyPrimaryConnector || isPrimaryLastRoundIncomingTarget)
                        const showOutgoingConnector =
                          hasOutgoingEdge.has(match.id) && !isPlacementMatch
                        const showMergeVertical = connectorMap.get(match.id)?.showMergeVertical === true
                        const verticalHeight = matchHeightPx + roundGapPx

                        return (
                          <div key={match.id}>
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
        </div>
      </CardInset>
    )
  }

  function renderFinalResultsStrip() {
    if (!isEliminationFormat) {
      return null
    }

    const rankTone: Record<1 | 2 | 3, string> = {
      1: 'border-[#c89f31]/60',
      2: 'border-[#9a9ab2]/60',
      3: 'border-[#c06a38]/60',
    }

    return (
      <CardInset className="border-white/10">
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-white">
          Final Results
        </p>
        <div className="grid gap-2 md:grid-cols-3">
          {eliminationPodium.map((entry) => {
            const label = entry.playerId ? (playerNameById.get(entry.playerId) ?? `Player #${entry.playerId}`) : 'TBD'

            return (
              <div key={entry.rank} className={cn('rounded-sm border bg-black/25 px-3 py-2', rankTone[entry.rank])}>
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

  function renderEliminationBracketTab() {
    if (isSingleElimination) {
      return (
        <div className="space-y-3">
          {renderFinalResultsStrip()}
          {renderEliminationRoundColumns(orderedRounds)}
        </div>
      )
    }

    const winnersRounds = doubleEliminationLanes.winners.length
      ? doubleEliminationLanes.winners
      : orderedRounds.filter((round) => normalizeFormatKey(round.bracket) !== 'lower')

    return (
      <div className="space-y-3">
        {renderFinalResultsStrip()}
        {renderEliminationRoundColumns(winnersRounds, 'Winners Bracket')}
        {renderEliminationRoundColumns(doubleEliminationLanes.losers, 'Losers Bracket')}
        {doubleEliminationLanes.finals.length > 0
          ? renderEliminationRoundColumns(doubleEliminationLanes.finals, 'Finals')
          : null}
      </div>
    )
  }

  function renderBracketTab() {
    if (matches.length === 0 && rounds.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          Bracket data is not generated yet for this tournament.
        </CardInset>
      )
    }

    if (isEliminationFormat) {
      return renderEliminationBracketTab()
    }

    const maxRoundNumber = rounds.length > 0 ? Math.max(...rounds.map((r) => r.round_number)) : 0
    const lastRoundMatches = matches.filter(
      (match) => (match.round?.round_number ?? 0) === maxRoundNumber,
    )
    const lastRoundAllDone =
      lastRoundMatches.length > 0 &&
      lastRoundMatches.every((match) => resolveMatchStatusKey(match) === 'completed')

    const showGenerateSwissRoundButton =
      isOrganizerOwner &&
      formatKey === 'swiss' &&
      isTournamentOngoing &&
      rounds.length > 0 &&
      lastRoundAllDone

    const allMatchesDone =
      matches.length > 0 && matches.every((match) => resolveMatchStatusKey(match) === 'completed')
    const hasFinalsGenerated = rounds.some((round) => {
      const bt = normalizeFormatKey(round.bracket_type)
      return bt === 'single_elimination' || bt === 'double_elimination'
    })

    const showGenerateDoubleStageFinalsButton =
      isOrganizerOwner &&
      formatKey === 'double_stage' &&
      isTournamentOngoing &&
      allMatchesDone &&
      !hasFinalsGenerated

    return (
      <div className="space-y-4">
        <CardInset className="border-bleyd-accent/15">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{typeLabel}</Badge>
            <Badge>Rounds: {rounds.length}</Badge>
            <Badge>Matches: {matches.length}</Badge>
          </div>
        </CardInset>

        {showGenerateSwissRoundButton ? (
          <CardInset className="border-bleyd-accent/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-white/65">All matches in the current round are complete.</p>
              <button
                type="button"
                onClick={() => void handleGenerateSwissNextRound()}
                disabled={isGeneratingSwissRound}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGeneratingSwissRound ? 'Generating…' : 'Generate Next Round'}
              </button>
            </div>
            {generateSwissRoundError ? (
              <p className="mt-1 text-xs text-[#f2b36f]">{generateSwissRoundError}</p>
            ) : null}
          </CardInset>
        ) : null}

        {showGenerateDoubleStageFinalsButton ? (
          <CardInset className="border-bleyd-accent/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-white/65">Group stage is complete. Ready to generate finals bracket.</p>
              <button
                type="button"
                onClick={() => void handleGenerateDoubleStageFinals()}
                disabled={isGeneratingDoubleStageFinals}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isGeneratingDoubleStageFinals ? 'Generating…' : 'Generate Finals'}
              </button>
            </div>
            {generateDoubleStageFinalsError ? (
              <p className="mt-1 text-xs text-[#f2b36f]">{generateDoubleStageFinalsError}</p>
            ) : null}
          </CardInset>
        ) : null}

        <div className="space-y-3">
          {orderedRounds.map((round) => {
            const roundMatches = matchesGroupedByRound.get(round.id) ?? []
            const bracketTypeLabel = formatLabelFromKey(round.bracket_type)
            const bracketSideLabel = round.bracket ? formatLabelFromKey(round.bracket) : null

            return (
              <CardInset key={round.id} className="border-white/10">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                    Round {round.round_number}
                  </p>
                  <Badge>{bracketTypeLabel}</Badge>
                  {bracketSideLabel ? <Badge>{bracketSideLabel}</Badge> : null}
                  {round.group_number ? <Badge>Group {round.group_number}</Badge> : null}
                </div>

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
      </div>
    )
  }

  function renderStandingsTab() {
    if (!canLoadStandings && !isEliminationFormat) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          Standings are currently available for Swiss, Round Robin, Single Elimination, and Double Elimination tournaments.
        </CardInset>
      )
    }

    if (isEliminationFormat) {
      if (eliminationStandingsRows.length === 0) {
        return (
          <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
            Standings will appear once players are registered.
          </CardInset>
        )
      }

      return (
        <CardInset className="border-white/10">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
              Standings
            </p>
            <Badge>{isTournamentOngoing ? 'Live' : 'Final/Current'}</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
              <thead>
                <tr>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Rank</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Participant</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">W-L-D</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Score</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Status</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Seed</th>
                  <th className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">Check-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {eliminationStandingsRows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.rank ?? '-'}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.name}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.record}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.scoreLabel}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.status}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">{row.seed ?? '-'}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-white/80">
                      {row.checkedInAt ? 'Checked In' : 'Not Checked In'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardInset>
      )
    }

    return (
      <CardInset className="border-white/10">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
            Standings
          </p>
          {isLoadingStandings ? <Badge>Loading</Badge> : null}
        </div>
        {standingsErrorMessage ? (
          <p className="text-sm text-[#f2b36f]">{standingsErrorMessage}</p>
        ) : standings?.columns?.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
              <thead>
                <tr>
                  {standings.columns.map((column) => (
                    <th key={column} className="whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-[0.12em]">
                      {column.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {(standings.standings ?? []).map((row, index) => (
                  <tr key={`${row.participant_id ?? index}`}>
                    {standings.columns?.map((column) => {
                      const value = row[column]
                      const participant =
                        column === 'participant' && typeof value === 'object' && value !== null
                          ? (value as Record<string, unknown>).blader_name ??
                            `Player #${String((value as Record<string, unknown>).id ?? '?')}`
                          : value

                      return (
                        <td key={`${column}-${index}`} className="whitespace-nowrap px-2 py-2 text-white/80">
                          {participant === null || participant === undefined || participant === ''
                            ? '-'
                            : String(participant)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-white/65">Standings will appear once matches are reported.</p>
        )}
      </CardInset>
    )
  }

  async function handleStartTournament() {
    if (!idOrSlug || !authSession.token || !canStartTournament || isStartingTournament) {
      return
    }

    setIsStartingTournament(true)
    setStartErrorMessage(null)

    try {
      const response = await apiRequest<DataEnvelope<TournamentStartResponse>>(
        `/tournaments/${idOrSlug}/start`,
        {
          method: 'POST',
          token: authSession.token,
        },
      )

      if (response.data?.tournament) {
        setTournament(response.data.tournament)
      }

      if (response.data?.rounds) {
        setRounds(response.data.rounds)
      }

      if (response.data?.matches) {
        setMatches(response.data.matches)
      }

      setActiveTab('bracket')
      setReloadKey((current) => current + 1)
    } catch (error) {
      setStartErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsStartingTournament(false)
    }
  }

  async function handleGenerateSwissNextRound() {
    if (!idOrSlug || !authSession.token || isGeneratingSwissRound) {
      return
    }

    setIsGeneratingSwissRound(true)
    setGenerateSwissRoundError(null)

    try {
      await apiRequest(`/tournaments/${idOrSlug}/bracket/swiss/generate-next-round`, {
        method: 'POST',
        token: authSession.token,
      })

      setReloadKey((current) => current + 1)
    } catch (error) {
      setGenerateSwissRoundError(resolveApiErrorMessage(error))
    } finally {
      setIsGeneratingSwissRound(false)
    }
  }

  async function handleGenerateDoubleStageFinals() {
    if (!idOrSlug || !authSession.token || isGeneratingDoubleStageFinals) {
      return
    }

    setIsGeneratingDoubleStageFinals(true)
    setGenerateDoubleStageFinalsError(null)

    try {
      await apiRequest(`/tournaments/${idOrSlug}/bracket/double-stage/generate-finals`, {
        method: 'POST',
        token: authSession.token,
      })

      setReloadKey((current) => current + 1)
    } catch (error) {
      setGenerateDoubleStageFinalsError(resolveApiErrorMessage(error))
    } finally {
      setIsGeneratingDoubleStageFinals(false)
    }
  }

  async function handleAssignMatchToStation(stationId: number, matchId: number) {
    if (!idOrSlug || !authSession.token || assigningMatchToStation !== null) {
      return
    }

    setAssigningMatchToStation(stationId)
    setStationAssignErrors((current) => {
      const next = { ...current }
      delete next[stationId]
      return next
    })

    try {
      const response = await apiRequest<DataEnvelope<TournamentMatchResource>>(
        `/tournaments/${idOrSlug}/matches/${matchId}`,
        {
          method: 'PATCH',
          token: authSession.token,
          body: { station_id: stationId },
        },
      )

      const updatedMatch = response.data
      setMatches((current) =>
        current.map((match) => (match.id === updatedMatch.id ? { ...match, ...updatedMatch } : match)),
      )
    } catch (error) {
      setStationAssignErrors((current) => ({
        ...current,
        [stationId]: resolveApiErrorMessage(error),
      }))
    } finally {
      setAssigningMatchToStation(null)
    }
  }

  async function handleRandomizeSeeds() {
    if (!idOrSlug || !authSession.token || isRandomizingSeeds) {
      return
    }

    setIsRandomizingSeeds(true)
    setRandomizeSeedsError(null)

    try {
      await apiRequest(`/tournaments/${idOrSlug}/players/reassign-seeds`, {
        method: 'POST',
        token: authSession.token,
        body: { randomize: true },
      })

      setReloadKey((current) => current + 1)
    } catch (error) {
      setRandomizeSeedsError(resolveApiErrorMessage(error))
    } finally {
      setIsRandomizingSeeds(false)
    }
  }

  async function handleRegisterTournament() {
    if (!idOrSlug || !authSession.token || !canRegisterToTournament || isRegisteringTournament) {
      return
    }

    setIsRegisteringTournament(true)
    setRegisterErrorMessage(null)
    setConfirmErrorMessage(null)

    try {
      const response = await apiRequest<DataEnvelope<TournamentJoinResponse>>(
        `/tournaments/${idOrSlug}/players`,
        {
          method: 'POST',
          token: authSession.token,
          body: {},
        },
      )

      const nextStatus = response.data?.status?.trim().toLowerCase()
      const fallbackStatus =
        tournament?.registration?.require_check_in && tournament?.registration?.check_in_admin_only
          ? 'pending'
          : 'active'

      setTournament((current) =>
        current
          ? {
              ...current,
              viewer_can_open:
                (nextStatus || fallbackStatus) === 'active'
                  ? current.registration?.require_check_in !== true ||
                    current.viewer_player?.checked_in_at != null
                  : false,
              viewer_requires_check_in:
                current.registration?.require_check_in === true &&
                current.viewer_player?.checked_in_at == null &&
                ((nextStatus || fallbackStatus) === 'pending' ||
                  (nextStatus || fallbackStatus) === 'active'),
              viewer_waiting_for_admin_check_in:
                current.registration?.require_check_in === true &&
                current.registration?.check_in_admin_only === true &&
                (nextStatus || fallbackStatus) === 'pending',
              viewer_player: {
                id: typeof response.data?.id === 'number' ? response.data.id : current.viewer_player?.id ?? null,
                status: nextStatus || fallbackStatus,
                checked_in_at: current.viewer_player?.checked_in_at ?? null,
              },
            }
          : current,
      )

      setReloadKey((current) => current + 1)
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsRegisteringTournament(false)
    }
  }

  async function handleSelfCheckInTournament() {
    if (
      !idOrSlug ||
      !authSession.token ||
      !canSelfCheckInNow ||
      !tournament?.viewer_player?.id ||
      isCheckingInTournament
    ) {
      return
    }

    setIsCheckingInTournament(true)
    setRegisterErrorMessage(null)
    setConfirmErrorMessage(null)

    try {
      const response = await apiRequest<DataEnvelope<TournamentPlayerCheckInResponse>>(
        `/tournaments/${idOrSlug}/players/${tournament.viewer_player.id}/check-in`,
        {
          method: 'POST',
          token: authSession.token,
          body: {},
        },
      )

      const nextStatus = response.data?.status?.trim().toLowerCase() || 'active'
      const checkedInAt = response.data?.checked_in_at || new Date().toISOString()

      setTournament((current) =>
        current
          ? {
              ...current,
              viewer_can_open: true,
              viewer_requires_check_in: false,
              viewer_waiting_for_admin_check_in: false,
              viewer_player: {
                id: current.viewer_player?.id ?? tournament.viewer_player?.id ?? null,
                status: nextStatus,
                checked_in_at: checkedInAt,
              },
            }
          : current,
      )

      setReloadKey((current) => current + 1)
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsCheckingInTournament(false)
    }
  }

  async function handleConfirmPendingPlayer(
    player: TournamentPlayerResource,
    options?: { checkIn?: boolean },
  ) {
    if (!idOrSlug || !authSession.token || !isOrganizerOwner || confirmingPlayerId === player.id) {
      return
    }

    const shouldCheckIn = options?.checkIn === true
    if (shouldCheckIn && !hasCheckInWindowOpened) {
      setConfirmErrorMessage(
        checkInOpensAtLabel
          ? `Check-in opens at ${checkInOpensAtLabel}.`
          : 'Check-in is not open yet.',
      )
      return
    }

    if (shouldCheckIn && hasTournamentStarted) {
      setConfirmErrorMessage('Check-in is closed because the tournament has already started.')
      return
    }

    setConfirmingPlayerId(player.id)
    setConfirmErrorMessage(null)

    try {
      const statusKey = normalizeFormatKey(player.status)
      const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
        `/tournaments/${idOrSlug}/players/${player.id}`,
        {
          method: 'PATCH',
          token: authSession.token,
          body: {
            ...(statusKey === 'pending' ? { status: 'active' } : {}),
            ...(shouldCheckIn ? { check_in: true } : {}),
          },
        },
      )

      const updatedPlayer = response.data
      setPlayers((current) =>
        current.map((entry) => (entry.id === player.id ? { ...entry, ...updatedPlayer } : entry)),
      )
    } catch (error) {
      setConfirmErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setConfirmingPlayerId(null)
    }
  }

  async function handleDeletePlayer() {
    if (!idOrSlug || !authSession.token || !deleteTargetPlayer || isDeletingPlayer) {
      return
    }

    setIsDeletingPlayer(true)
    setDeleteErrorMessage(null)

    try {
      await apiRequest(`/tournaments/${idOrSlug}/players/${deleteTargetPlayer.id}`, {
        method: 'DELETE',
        token: authSession.token,
      })
      setPlayers((current) => current.filter((p) => p.id !== deleteTargetPlayer.id))
      setDeleteTargetPlayer(null)
    } catch (error) {
      setDeleteErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsDeletingPlayer(false)
    }
  }

  function renderStationsTab() {
    if (stations.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          No stations configured for this tournament yet.
        </CardInset>
      )
    }

    const stationMatchCount = new Map<number, number>()
    matches.forEach((match) => {
      if (!match.station_id) {
        return
      }

      stationMatchCount.set(match.station_id, (stationMatchCount.get(match.station_id) ?? 0) + 1)
    })

    const unassignedPendingMatches = matches.filter(
      (match) => !match.station_id && normalizeFormatKey(match.status) === 'pending',
    )

    const canAssignStations = isOrganizerOwner && isTournamentOngoing

    return (
      <div className="grid gap-3 md:grid-cols-2">
        {stations.map((station) => {
          const usage = stationMatchCount.get(station.id) ?? 0
          const isAssigning = assigningMatchToStation === station.id
          const assignError = stationAssignErrors[station.id] ?? null

          return (
            <CardInset key={station.id} className="border-white/10">
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                {station.name || `Station #${station.id}`}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone={station.is_active ? 'accent' : 'warning'}>
                  {station.is_active ? 'Active' : 'Inactive'}
                </Badge>
                <Badge>Matches: {usage}</Badge>
              </div>
              {canAssignStations ? (
                <div className="mt-3">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-white/60">
                    Assign match
                  </label>
                  <select
                    disabled={isAssigning || assigningMatchToStation !== null}
                    defaultValue=""
                    onChange={(e) => {
                      const matchId = Number(e.target.value)
                      if (matchId) {
                        void handleAssignMatchToStation(station.id, matchId)
                        e.target.value = ''
                      }
                    }}
                    className="w-full rounded-sm border border-white/15 bg-black/35 px-2 py-1.5 text-xs text-white/85 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/60 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="" disabled>
                      {isAssigning ? 'Assigning…' : '— Select a pending match —'}
                    </option>
                    {unassignedPendingMatches.map((match) => {
                      const p1 = resolveMatchParticipantName(match, 1)
                      const p2 = resolveMatchParticipantName(match, 2)
                      return (
                        <option key={match.id} value={match.id}>
                          Match {match.match_number ?? match.id}: {p1} vs {p2}
                        </option>
                      )
                    })}
                    {unassignedPendingMatches.length === 0 ? (
                      <option disabled value="">
                        No unassigned pending matches
                      </option>
                    ) : null}
                  </select>
                  {assignError ? (
                    <p className="mt-1 text-[11px] text-[#f2b36f]">{assignError}</p>
                  ) : null}
                </div>
              ) : null}
            </CardInset>
          )
        })}
      </div>
    )
  }

  function renderPlayersTab() {
    if (players.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          No players joined this tournament yet.
        </CardInset>
      )
    }

    const canRandomizeSeeds =
      isOrganizerOwner &&
      (normalizeFormatKey(tournament?.status) === 'registration_open' ||
        normalizeFormatKey(tournament?.status) === 'registration_closed')

    return (
      <>
        {canRandomizeSeeds ? (
          <CardInset className="border-bleyd-accent/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-white/65">Randomize seed order before bracket generation.</p>
              <button
                type="button"
                onClick={() => void handleRandomizeSeeds()}
                disabled={isRandomizingSeeds}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/15 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRandomizingSeeds ? 'Randomizing…' : 'Randomize Seeds'}
              </button>
            </div>
            {randomizeSeedsError ? (
              <p className="mt-1 text-xs text-[#f2b36f]">{randomizeSeedsError}</p>
            ) : null}
          </CardInset>
        ) : null}

        <CardInset className="border-white/10 p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs text-white/85">
              <thead>
                <tr>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">Player</th>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">Status</th>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">Seed</th>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">W-L-D</th>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">Score</th>
                  <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]">Check-In</th>
                  {isOrganizerOwner ? (
                    <th className="whitespace-nowrap px-2.5 py-2 font-semibold uppercase tracking-[0.12em]" />
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {players.map((player) => (
                  <tr key={player.id}>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/82">
                      {player.user?.blader_name || `Player #${player.user_id ?? player.id}`}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                      {formatLabelFromKey(player.status)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                      {player.seed ?? '-'}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                      {`${player.wins ?? 0}-${player.losses ?? 0}-${player.draws ?? 0}`}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                      {player.score ?? '-'}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-white/72">
                      {player.checked_in_at ? 'Checked In' : 'Not Checked In'}
                    </td>
                    {isOrganizerOwner ? (
                      <td className="whitespace-nowrap px-2.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteErrorMessage(null)
                            setDeleteTargetPlayer(player)
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
                          aria-label={`Remove ${player.user?.blader_name ?? 'player'}`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardInset>

        <Dialog
          open={deleteTargetPlayer !== null}
          onOpenChange={(open) => {
            if (!open && !isDeletingPlayer) {
              setDeleteTargetPlayer(null)
              setDeleteErrorMessage(null)
            }
          }}
        >
          <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md" aria-describedby={undefined}>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
                <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                  Remove Player
                </DialogTitle>
              </div>
            </DialogHeader>

            <p className="text-sm text-white/75">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-white">
                {deleteTargetPlayer?.user?.blader_name ?? `Player #${deleteTargetPlayer?.id}`}
              </span>{' '}
              from this tournament? This action cannot be undone.
            </p>

            {deleteErrorMessage ? (
              <p className="text-xs text-[#f2b36f]">{deleteErrorMessage}</p>
            ) : null}

            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetPlayer(null)
                  setDeleteErrorMessage(null)
                }}
                disabled={isDeletingPlayer}
                className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDeletePlayer()}
                disabled={isDeletingPlayer}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-red-500/60 bg-red-500/80 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                {isDeletingPlayer ? 'Removing…' : 'Remove Player'}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  function renderConfirmationsTab() {
    const registrationPendingPlayers = players.filter(
      (player) => normalizeFormatKey(player.status) === 'pending',
    )
    const checkInPendingPlayers =
      requiresCheckIn && checkInAdminOnly
        ? players.filter(
            (player) =>
              normalizeFormatKey(player.status) === 'active' && !player.checked_in_at,
          )
        : []

    if (registrationPendingPlayers.length === 0 && checkInPendingPlayers.length === 0) {
      return (
        <CardInset className="border-white/10 px-4 py-8 text-center text-sm text-white/65">
          No pending registration or check-in confirmations.
        </CardInset>
      )
    }

    return (
      <div className="space-y-3">
        {registrationPendingPlayers.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
              Registration Confirmations
            </p>
            {registrationPendingPlayers.map((player) => (
              <CardInset key={player.id} className="border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                      {player.user?.blader_name || `Player #${player.user_id ?? player.id}`}
                    </p>
                    <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConfirmPendingPlayer(player)}
                    disabled={confirmingPlayerId === player.id}
                    className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/15 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {confirmingPlayerId === player.id ? 'Confirming…' : 'Accept registration'}
                  </button>
                </div>
              </CardInset>
            ))}
          </div>
        ) : null}

        {checkInPendingPlayers.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
              Check-In Confirmations
            </p>
            {checkInPendingPlayers.map((player) => (
              <CardInset key={player.id} className="border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                      {player.user?.blader_name || `Player #${player.user_id ?? player.id}`}
                    </p>
                    <p className="text-xs text-white/62">Status: {formatLabelFromKey(player.status)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConfirmPendingPlayer(player, { checkIn: true })}
                    disabled={confirmingPlayerId === player.id || !hasCheckInWindowOpened || hasTournamentStarted}
                    className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/65 bg-bleyd-accent/15 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {confirmingPlayerId === player.id
                      ? 'Confirming…'
                      : !hasCheckInWindowOpened
                        ? checkInOpensAtLabel
                          ? `Opens @ ${checkInOpensAtLabel}`
                          : 'Not open yet'
                        : hasTournamentStarted
                          ? 'Check-in closed'
                          : 'Confirm check-in'}
                  </button>
                </div>
              </CardInset>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <MainLayout>
      <div className="bleyd-page-shell">
        <SiteNavbar />

        <main className="mt-3 space-y-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <Link
                to={routePaths.tournaments}
                className="inline-flex items-center gap-1 text-xs text-white/70 transition hover:text-white"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back
              </Link>
              <h1 className="font-display text-xl uppercase tracking-[0.12em] text-white sm:text-2xl">
                {tournament?.title || 'Tournament'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-white/78">
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                  Players: {playersCount}
                </span>
                <span className="hidden text-white/35 sm:inline">•</span>
                <span className="inline-flex items-center gap-1">
                  <Trophy className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                  Type: {typeLabel}
                </span>
                <span className="hidden text-white/35 sm:inline">•</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                  {formatScheduleRange(tournament?.starts_at, tournament?.ends_at)}
                </span>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              <Badge tone="muted">{statusLabel}</Badge>
              {isOrganizerOwner &&
              idOrSlug &&
              (normalizeFormatKey(tournament?.status) === 'draft' ||
                normalizeFormatKey(tournament?.status) === 'registration_open') ? (
                <Link
                  to={routePaths.tournamentEdit(idOrSlug)}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/25 bg-transparent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/88 transition hover:border-white/45 hover:text-white"
                >
                  <SquarePen className="size-3.5" aria-hidden="true" />
                  Edit
                </Link>
              ) : null}
              {isOrganizerOwner ? (
                <button
                  type="button"
                  onClick={() => void handleStartTournament()}
                  disabled={!canStartTournament || isStartingTournament}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/60 bg-transparent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white/88 transition disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  {isStartingTournament ? 'Starting…' : isTournamentOngoing ? 'Started' : 'Start'}
                </button>
              ) : null}
            </div>
          </div>
          {startErrorMessage ? <p className="text-xs text-[#f2b36f]">{startErrorMessage}</p> : null}
          {registerErrorMessage ? <p className="text-xs text-[#f2b36f]">{registerErrorMessage}</p> : null}
          {confirmErrorMessage ? <p className="text-xs text-[#f2b36f]">{confirmErrorMessage}</p> : null}

          {isLoading ? (
            <Card className="border-white/10 bg-black/30">
              <CardContent className="py-10 text-center text-sm text-white/65">
                Loading tournament details…
              </CardContent>
            </Card>
          ) : errorMessage ? (
            <Card className="border-[#f2b36f]/40 bg-black/30">
              <CardContent className="py-10 text-center text-sm text-[#f2b36f]">
                {errorMessage}
              </CardContent>
            </Card>
          ) : (
            <>
              {showViewerAccessCard ? (
                <Card className="border-white/10 bg-black/30">
                  <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      {viewerAccessMessage ? (
                        <p className="text-sm text-white/75">{viewerAccessMessage}</p>
                      ) : (
                        <p className="text-sm text-white/75">
                          Tournament details are available in read-only mode.
                        </p>
                      )}
                      {authSession.capabilities.can_access_admin_panel && !canRegisterToTournament && !isOrganizerOwner && !tournament?.viewer_player?.id ? (
                        <p className="text-[11px] uppercase tracking-[0.1em] text-white/35">Admins cannot register</p>
                      ) : null}
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                      {canSelfCheckIn ? (
                        <button
                          type="button"
                          onClick={() => void handleSelfCheckInTournament()}
                          disabled={isCheckingInTournament || !canSelfCheckInNow}
                          className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                          {isCheckingInTournament
                            ? 'Checking in…'
                            : !hasCheckInWindowOpened && checkInOpensAtLabel
                              ? `Opens @ ${checkInOpensAtLabel}`
                              : hasTournamentStarted
                                ? 'Check-in closed'
                                : 'Check in'}
                        </button>
                      ) : null}
                      {canRegisterToTournament ? (
                        <button
                          type="button"
                          onClick={() => void handleRegisterTournament()}
                          disabled={isRegisteringTournament}
                          className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/12 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/90 hover:bg-bleyd-accent/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                          {isRegisteringTournament ? 'Registering…' : 'Register'}
                        </button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            <section className="grid gap-3 xl:grid-cols-[180px_1fr]">
              <Card className="overflow-hidden border-white/10 bg-black/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs">View</CardTitle>
                </CardHeader>
                <CardContent className="flex gap-2 overflow-x-auto pb-1 xl:block xl:space-y-1 xl:overflow-visible">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex h-9 shrink-0 items-center rounded-sm border px-3 text-left text-sm transition xl:w-full',
                        activeTab === tab.id
                          ? 'border-bleyd-accent/45 bg-bleyd-accent/20 text-white'
                          : 'border-white/10 bg-black/25 text-white/78 hover:border-white/20 hover:text-white',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-white/10 bg-black/30">
                <CardHeader className="pb-2">
                  <CardTitle>{tabs.find((tab) => tab.id === activeTab)?.label || 'Bracket'}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activeTab === 'bracket' ? renderBracketTab() : null}
                  {activeTab === 'standings' ? renderStandingsTab() : null}
                  {activeTab === 'stations' ? renderStationsTab() : null}
                  {activeTab === 'players' ? renderPlayersTab() : null}
                  {activeTab === 'confirmations' ? renderConfirmationsTab() : null}
                </CardContent>
              </Card>
            </section>
            </>
          )}

          {selectedMatch ? (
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
                      onClick={() => setMatchModalTab('details')}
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
                      onClick={() => setMatchModalTab('report')}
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
                    onClick={closeMatchReportModal}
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
                          <p>{resolveMatchParticipantName(selectedMatch, 1)}</p>
                          <p>{resolveMatchParticipantName(selectedMatch, 2)}</p>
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
                          <label className="text-sm text-white/82">{resolveMatchParticipantName(selectedMatch, 1)}</label>
                          <input
                            type="number"
                            min={0}
                            value={participant1ScoreInput}
                            onChange={(event) => setParticipant1ScoreInput(event.target.value)}
                            className="h-9 rounded-sm border border-white/12 bg-black/35 px-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                          />
                          <label className="text-sm text-white/82">{resolveMatchParticipantName(selectedMatch, 2)}</label>
                          <input
                            type="number"
                            min={0}
                            value={participant2ScoreInput}
                            onChange={(event) => setParticipant2ScoreInput(event.target.value)}
                            className="h-9 rounded-sm border border-white/12 bg-black/35 px-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                          />
                        </div>
                      </CardInset>

                      <CardInset className="border-bleyd-accent/25 bg-black/30">
                        <p className="mb-2 text-center text-2xl font-semibold italic text-bleyd-accent">Verify the winner</p>
                        <div className="mx-auto flex max-w-full flex-col overflow-hidden rounded-md border border-bleyd-accent/35 bg-black/35 sm:max-w-[320px] sm:flex-row">
                          <button
                            type="button"
                            onClick={() => {
                              setReportResult('p1')
                              setReportWinnerId(selectedMatch.participant1_id ?? null)
                            }}
                            className={cn(
                              'h-9 flex-1 px-3 text-xs font-semibold uppercase tracking-[0.16em] transition',
                              reportWinnerId === (selectedMatch.participant1_id ?? null)
                                ? 'bg-bleyd-accent/28 text-white'
                                : 'text-white/70 hover:bg-bleyd-accent/12',
                            )}
                          >
                            {resolveMatchParticipantName(selectedMatch, 1)}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReportResult('p2')
                              setReportWinnerId(selectedMatch.participant2_id ?? null)
                            }}
                            className={cn(
                              'h-9 flex-1 border-t border-bleyd-accent/30 px-3 text-xs font-semibold uppercase tracking-[0.16em] transition sm:border-l sm:border-t-0',
                              reportWinnerId === (selectedMatch.participant2_id ?? null)
                                ? 'bg-bleyd-accent/28 text-white'
                                : 'text-white/70 hover:bg-bleyd-accent/12',
                            )}
                          >
                            {resolveMatchParticipantName(selectedMatch, 2)}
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
                          onClick={() => void handleReportMatchResult()}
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
          ) : null}
        </main>
      </div>
    </MainLayout>
  )
}

export default TournamentDetailPage
