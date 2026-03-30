import { useEffect, useMemo, useState } from 'react'

import { getAccountOwnerUserId } from '../../auth/policies/authPolicy'
import { useAppSelector } from '../../../store/hooks'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'
import {
  assignMatchToStation,
  checkInTournamentPlayer,
  confirmTournamentPlayer,
  deleteTournamentPlayer,
  fetchTournamentDetailBundle,
  fetchTournamentStandings,
  generateDoubleStageFinals,
  generateSwissNextRound,
  randomizeTournamentSeeds,
  registerTournament,
  startTournament,
} from '../services/tournamentDetailService'
import type {
  DetailTab,
  TournamentDetailTabOption,
  TournamentMatchResource,
  TournamentPlayerResource,
  TournamentResource,
  TournamentRoundResource,
  TournamentStandingsResponse,
  TournamentStationResource,
} from '../types/tournamentDetail'
import {
  formatLabelFromKey,
  formatScheduleRange,
  formatTimeOnly,
  normalizeFormatKey,
} from '../utils/tournamentDetail'
import {
  buildMatchesGroupedByRound,
  buildPlayerNameById,
  getDoubleEliminationLanes,
  getEliminationPodium,
  getEliminationStandingsRows,
  getOrderedRounds,
  getTournamentFormatKey,
} from '../utils/tournamentDetailDerived'
import { useTournamentMatchReport } from './useTournamentMatchReport'

type UseTournamentDetailPageOptions = {
  idOrSlug: string | null
}

export function useTournamentDetailPage({ idOrSlug }: UseTournamentDetailPageOptions) {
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
        const response = await fetchTournamentDetailBundle(idOrSlug, {
          signal: controller.signal,
          token: authSession.token,
        })

        setTournament(response.tournament)
        setRounds(response.rounds)
        setMatches(response.matches)
        setStations(response.stations)
        setPlayers(response.players)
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

  const formatKey = useMemo(
    () => getTournamentFormatKey(tournament, rounds, matches),
    [matches, rounds, tournament],
  )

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
        const response = await fetchTournamentStandings(idOrSlug, {
          signal: controller.signal,
          token: authSession.token,
        })

        setStandings(response)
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

  const playerNameById = useMemo(() => buildPlayerNameById(players), [players])
  const matchesGroupedByRound = useMemo(() => buildMatchesGroupedByRound(matches), [matches])
  const orderedRounds = useMemo(() => getOrderedRounds(rounds), [rounds])

  const isSingleElimination = formatKey === 'single_elimination'
  const isDoubleElimination = formatKey === 'double_elimination'
  const isEliminationFormat = isSingleElimination || isDoubleElimination

  const doubleEliminationLanes = useMemo(
    () => getDoubleEliminationLanes(orderedRounds),
    [orderedRounds],
  )
  const eliminationPodium = useMemo(
    () => getEliminationPodium(players, matches, tournament?.winner_player_id),
    [matches, players, tournament?.winner_player_id],
  )
  const eliminationStandingsRows = useMemo(
    () => getEliminationStandingsRows(players, eliminationPodium, isEliminationFormat),
    [eliminationPodium, isEliminationFormat, players],
  )

  const playersCount = tournament?.players_count ?? players.length
  const typeLabel = formatLabelFromKey(tournament?.format?.name || formatKey)
  const statusLabel = tournament?.status ? formatLabelFromKey(tournament.status) : 'Draft'
  const scheduleLabel = formatScheduleRange(tournament?.starts_at, tournament?.ends_at)
  const isTournamentOngoing = tournamentStatusKey === 'ongoing'
  const canStartTournament = Boolean(
    isOrganizerOwner &&
      authSession.token &&
      !isTournamentOngoing &&
      normalizeFormatKey(tournament?.status) !== 'completed' &&
      normalizeFormatKey(tournament?.status) !== 'cancelled',
  )
  const showEditButton = Boolean(
    isOrganizerOwner &&
      idOrSlug &&
      (normalizeFormatKey(tournament?.status) === 'draft' ||
        normalizeFormatKey(tournament?.status) === 'registration_open'),
  )

  const tabs: TournamentDetailTabOption[] = useMemo(() => {
    const nextTabs: TournamentDetailTabOption[] = [
      { id: 'bracket', label: 'Bracket' },
      { id: 'standings', label: 'Standings' },
      { id: 'stations', label: 'Stations' },
      { id: 'players', label: 'Players' },
    ]

    if (isOrganizerOwner) {
      nextTabs.push({ id: 'confirmations', label: 'Confirmations' })
    }

    return nextTabs
  }, [isOrganizerOwner])

  useEffect(() => {
    if (activeTab === 'confirmations' && !isOrganizerOwner) {
      setActiveTab('bracket')
    }
  }, [activeTab, isOrganizerOwner])

  const matchReport = useTournamentMatchReport({
    idOrSlug,
    token: authSession.token,
    matches,
    setMatches,
    setPlayers,
    resolveErrorMessage: resolveApiErrorMessage,
  })

  async function handleStartTournament() {
    if (!idOrSlug || !authSession.token || !canStartTournament || isStartingTournament) {
      return
    }

    setIsStartingTournament(true)
    setStartErrorMessage(null)

    try {
      const response = await startTournament(idOrSlug, authSession.token)

      if (response?.tournament) {
        setTournament(response.tournament)
      }

      if (response?.rounds) {
        setRounds(response.rounds)
      }

      if (response?.matches) {
        setMatches(response.matches)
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
      await generateSwissNextRound(idOrSlug, authSession.token)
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
      await generateDoubleStageFinals(idOrSlug, authSession.token)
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
      const updatedMatch = await assignMatchToStation(idOrSlug, matchId, stationId, authSession.token)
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
      await randomizeTournamentSeeds(idOrSlug, authSession.token)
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
      const response = await registerTournament(idOrSlug, authSession.token)
      const nextStatus = response?.status?.trim().toLowerCase()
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
                id: typeof response?.id === 'number' ? response.id : current.viewer_player?.id ?? null,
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
      const response = await checkInTournamentPlayer(
        idOrSlug,
        tournament.viewer_player.id,
        authSession.token,
      )
      const nextStatus = response?.status?.trim().toLowerCase() || 'active'
      const checkedInAt = response?.checked_in_at || new Date().toISOString()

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
      const updatedPlayer = await confirmTournamentPlayer(
        idOrSlug,
        player.id,
        {
          ...(statusKey === 'pending' ? { status: 'active' as const } : {}),
          ...(shouldCheckIn ? { check_in: true } : {}),
        },
        authSession.token,
      )

      setPlayers((current) =>
        current.map((entry) => (entry.id === player.id ? { ...entry, ...updatedPlayer } : entry)),
      )
    } catch (error) {
      setConfirmErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setConfirmingPlayerId(null)
    }
  }

  function openDeletePlayerDialog(player: TournamentPlayerResource) {
    setDeleteErrorMessage(null)
    setDeleteTargetPlayer(player)
  }

  function closeDeletePlayerDialog() {
    if (isDeletingPlayer) {
      return
    }

    setDeleteTargetPlayer(null)
    setDeleteErrorMessage(null)
  }

  async function handleDeletePlayer() {
    if (!idOrSlug || !authSession.token || !deleteTargetPlayer || isDeletingPlayer) {
      return
    }

    setIsDeletingPlayer(true)
    setDeleteErrorMessage(null)

    try {
      await deleteTournamentPlayer(idOrSlug, deleteTargetPlayer.id, authSession.token)
      setPlayers((current) => current.filter((player) => player.id !== deleteTargetPlayer.id))
      setDeleteTargetPlayer(null)
    } catch (error) {
      setDeleteErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsDeletingPlayer(false)
    }
  }

  return {
    activeTab,
    tabs,
    setActiveTab,
    pageState: {
      isLoading,
      errorMessage,
    },
    alerts: {
      startErrorMessage,
      registerErrorMessage,
      confirmErrorMessage,
    },
    header: {
      idOrSlug,
      title: tournament?.title || 'Tournament',
      playersCount,
      typeLabel,
      statusLabel,
      scheduleLabel,
      isOrganizerOwner,
      showEditButton,
      isStartingTournament,
      isTournamentOngoing,
      canStartTournament,
      onStartTournament: handleStartTournament,
    },
    viewerAccess: {
      show: showViewerAccessCard,
      viewerAccessMessage,
      showAdminCannotRegisterNote:
        authSession.capabilities.can_access_admin_panel &&
        !canRegisterToTournament &&
        !isOrganizerOwner &&
        !tournament?.viewer_player?.id,
      canSelfCheckIn,
      canSelfCheckInNow,
      hasCheckInWindowOpened,
      checkInOpensAtLabel,
      hasTournamentStarted,
      isCheckingInTournament,
      onSelfCheckInTournament: handleSelfCheckInTournament,
      canRegisterToTournament,
      isRegisteringTournament,
      onRegisterTournament: handleRegisterTournament,
    },
    bracket: {
      formatKey,
      typeLabel,
      rounds,
      matches,
      players,
      orderedRounds,
      matchesGroupedByRound,
      playerNameById,
      isSingleElimination,
      isDoubleElimination,
      isEliminationFormat,
      doubleEliminationLanes,
      eliminationPodium,
      isOrganizerOwner,
      isTournamentOngoing,
      reportingMatchId: matchReport.reportingMatchId,
      onOpenMatchReportModal: matchReport.openMatchReportModal,
      isGeneratingSwissRound,
      generateSwissRoundError,
      onGenerateSwissNextRound: handleGenerateSwissNextRound,
      isGeneratingDoubleStageFinals,
      generateDoubleStageFinalsError,
      onGenerateDoubleStageFinals: handleGenerateDoubleStageFinals,
    },
    standings: {
      canLoadStandings,
      isEliminationFormat,
      eliminationStandingsRows,
      isTournamentOngoing,
      isLoadingStandings,
      standingsErrorMessage,
      standings,
    },
    stations: {
      stations,
      matches,
      playerNameById,
      isOrganizerOwner,
      isTournamentOngoing,
      assigningMatchToStation,
      stationAssignErrors,
      onAssignMatchToStation: handleAssignMatchToStation,
    },
    playersTab: {
      players,
      tournamentStatusKey,
      isOrganizerOwner,
      isRandomizingSeeds,
      randomizeSeedsError,
      onRandomizeSeeds: handleRandomizeSeeds,
      deleteTargetPlayer,
      isDeletingPlayer,
      deleteErrorMessage,
      onOpenDeletePlayerDialog: openDeletePlayerDialog,
      onCloseDeletePlayerDialog: closeDeletePlayerDialog,
      onDeletePlayer: handleDeletePlayer,
    },
    confirmations: {
      players,
      requiresCheckIn,
      checkInAdminOnly,
      confirmingPlayerId,
      hasCheckInWindowOpened,
      hasTournamentStarted,
      checkInOpensAtLabel,
      onConfirmPendingPlayer: handleConfirmPendingPlayer,
    },
    matchModal: {
      selectedMatch: matchReport.selectedMatch,
      matchModalTab: matchReport.matchModalTab,
      setMatchModalTab: matchReport.setMatchModalTab,
      playerNameById,
      reportingMatchId: matchReport.reportingMatchId,
      onClose: matchReport.closeMatchReportModal,
      reportResult: matchReport.reportResult,
      setReportResult: matchReport.setReportResult,
      reportWinnerId: matchReport.reportWinnerId,
      setReportWinnerId: matchReport.setReportWinnerId,
      participant1ScoreInput: matchReport.participant1ScoreInput,
      setParticipant1ScoreInput: matchReport.setParticipant1ScoreInput,
      participant2ScoreInput: matchReport.participant2ScoreInput,
      setParticipant2ScoreInput: matchReport.setParticipant2ScoreInput,
      reportErrorMessage: matchReport.reportErrorMessage,
      onSubmit: matchReport.handleReportMatchResult,
    },
  }
}
