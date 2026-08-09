import { useInfiniteQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { toast } from '../../../components/ui/toast'
import { canSuperviseTournaments, getAccountOwnerUserId, isChildProfileActive } from '../../auth/policies/authPolicy'
import { routePaths } from '../../../routes/route-paths'
import { useAppSelector } from '../../../store/hooks'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'
import {
  acceptTournamentInvite,
  addGuestTournamentPlayer,
  assignMatchToStation,
  checkInTournamentPlayer,
  confirmTournamentPlayer,
  createTournamentStation,
  deleteTournament,
  deleteTournamentStation,
  approveTournamentPlayer,
  declineTournamentPlayer,
  deleteTournamentPlayer,
  requestTournamentWithdrawal,
  cancelTournamentWithdrawalRequest,
  approveTournamentWithdrawal,
  declineTournamentWithdrawal,
  refundTournamentPlayer,
  fetchTournamentDetailBundle,
  fetchTournamentActivityLogs,
  fetchTournamentMatches,
  fetchTournamentStandings,
  endTournament,
  generateDoubleStageFinals,
  generateSwissNextRound,
  randomizeTournamentSeeds,
  registerTournament,
  startTournament,
  updateTournamentStation,
  updateTournamentSwissRounds,
} from '../services/tournamentDetailService'
import type {
  DetailTab,
  TournamentActivityCategory,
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
  resolveMatchStatusKey,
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

type TournamentStationDialogInput = {
  name: string
  live_stream_url?: string | null
  description?: string | null
  is_active?: boolean
}

export function useTournamentDetailPage({ idOrSlug }: UseTournamentDetailPageOptions) {
  const authSession = useAppSelector((state) => state.auth)
  const navigate = useNavigate()
  const activeProfileId = authSession.userId
  const accountOwnerUserId = getAccountOwnerUserId(authSession, { requireAccountProfile: true })
  const [searchParams, setSearchParams] = useSearchParams()
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStandings, setIsLoadingStandings] = useState(false)
  const [isStartingTournament, setIsStartingTournament] = useState(false)
  const [isRegisteringTournament, setIsRegisteringTournament] = useState(false)
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [isAcceptingInvite, setIsAcceptingInvite] = useState(false)
  const [isCheckingInTournament, setIsCheckingInTournament] = useState(false)
  const [confirmingPlayerId, setConfirmingPlayerId] = useState<number | null>(null)
  const [deleteTargetPlayer, setDeleteTargetPlayer] = useState<TournamentPlayerResource | null>(null)
  const [isDeletingPlayer, setIsDeletingPlayer] = useState(false)
  const [actioningPlayerId, setActioningPlayerId] = useState<number | null>(null)
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null)
  const [isTournamentDeleteDialogOpen, setIsTournamentDeleteDialogOpen] = useState(false)
  const [isDeletingTournament, setIsDeletingTournament] = useState(false)
  const [deleteTournamentErrorMessage, setDeleteTournamentErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [standingsErrorMessage, setStandingsErrorMessage] = useState<string | null>(null)
  const [startErrorMessage, setStartErrorMessage] = useState<string | null>(null)
  const [registerErrorMessage, setRegisterErrorMessage] = useState<string | null>(null)
  const [confirmErrorMessage, setConfirmErrorMessage] = useState<string | null>(null)
  const [privateAccessNotice, setPrivateAccessNotice] = useState<string | null>(null)
  const [tournament, setTournament] = useState<TournamentResource | null>(null)
  const [rounds, setRounds] = useState<TournamentRoundResource[]>([])
  const [matches, setMatches] = useState<TournamentMatchResource[]>([])
  const [stations, setStations] = useState<TournamentStationResource[]>([])
  const [players, setPlayers] = useState<TournamentPlayerResource[]>([])
  const [standings, setStandings] = useState<TournamentStandingsResponse | null>(null)
  const [activityLogCategory, setActivityLogCategory] = useState<TournamentActivityCategory>('all')
  const [isGeneratingSwissRound, setIsGeneratingSwissRound] = useState(false)
  const [generateSwissRoundError, setGenerateSwissRoundError] = useState<string | null>(null)
  const [isSavingSwissRounds, setIsSavingSwissRounds] = useState(false)
  const [saveSwissRoundsError, setSaveSwissRoundsError] = useState<string | null>(null)
  const [isGeneratingDoubleStageFinals, setIsGeneratingDoubleStageFinals] = useState(false)
  const [generateDoubleStageFinalsError, setGenerateDoubleStageFinalsError] = useState<string | null>(null)
  const [isEndingTournament, setIsEndingTournament] = useState(false)
  const [endTournamentError, setEndTournamentError] = useState<string | null>(null)
  const [assigningMatchToStation, setAssigningMatchToStation] = useState<number | null>(null)
  const [stationAssignErrors, setStationAssignErrors] = useState<Record<number, string>>({})
  const [isStationDialogOpen, setIsStationDialogOpen] = useState(false)
  const [stationDialogMode, setStationDialogMode] = useState<'create' | 'edit'>('create')
  const [editingStation, setEditingStation] = useState<TournamentStationResource | null>(null)
  const [isSavingStation, setIsSavingStation] = useState(false)
  const [isDeletingStation, setIsDeletingStation] = useState(false)
  const [stationDialogErrorMessage, setStationDialogErrorMessage] = useState<string | null>(null)
  const [isRandomizingSeeds, setIsRandomizingSeeds] = useState(false)
  const [randomizeSeedsError, setRandomizeSeedsError] = useState<string | null>(null)
  const [isAddGuestDialogOpen, setIsAddGuestDialogOpen] = useState(false)
  const [isAddingGuest, setIsAddingGuest] = useState(false)
  const [guestErrorMessage, setGuestErrorMessage] = useState<string | null>(null)
  const isMountedRef = useRef(true)
  const autoGenerationAttemptKeys = useRef<Set<string>>(new Set())
  const activeTab = resolveDetailTab(searchParams.get('tab'))

  function resetTournamentBundleState() {
    setTournament(null)
    setRounds([])
    setMatches([])
    setStations([])
    setPlayers([])
  }

  function setActiveTab(nextTab: DetailTab) {
    if (isPrivatePreview && nextTab !== 'overview') {
      setPrivateAccessNotice('Join this private tournament to view brackets, standings, stations, bladers, and logs.')
      return
    }

    setPrivateAccessNotice(null)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)

      if (nextTab === 'overview') {
        next.delete('tab')
      } else {
        next.set('tab', nextTab)
      }

      return next
    }, { replace: true })
  }

  useEffect(() => {
    if (!idOrSlug) {
      resetTournamentBundleState()
      setStandings(null)
      setStandingsErrorMessage(null)
      setErrorMessage('Tournament ID is missing.')
      setIsLoading(false)
      return
    }

    const controller = new AbortController()

    void (async () => {
      setIsLoading(true)
      setErrorMessage(null)
      resetTournamentBundleState()
      setStandings(null)
      setStandingsErrorMessage(null)
      setRegisterErrorMessage(null)
      setConfirmErrorMessage(null)
      setSaveSwissRoundsError(null)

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
  }, [activeProfileId, authSession.isAuthenticated, authSession.token, idOrSlug, reloadKey])

  const formatKey = useMemo(
    () => getTournamentFormatKey(tournament, rounds, matches),
    [matches, rounds, tournament],
  )

  const isDoubleStage = normalizeFormatKey(tournament?.type?.name) === 'double_stage'
  const canLoadStandings =
    formatKey === 'swiss' || formatKey === 'round_robin' || isDoubleStage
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
  const tournamentStatusKey = normalizeFormatKey(tournament?.status)
  const isTournamentHistorical =
    tournamentStatusKey === 'completed' || tournamentStatusKey === 'cancelled'
  const isTournamentStarted = tournamentStatusKey === 'ongoing' || isTournamentHistorical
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
  // PRD-36: supervisors (admins + moderators) can manage tournaments they don't own —
  // edit settings, approve/decline joins, seed reassignment, and bracket/station/match
  // management. Money-moving actions (refund, removal, withdrawal approve/decline) stay
  // owner-only and remain gated on `isOrganizerOwner`.
  const canManageTournament = isOrganizerOwner || canSuperviseTournaments(authSession)
  const isSupervisingTournament = canManageTournament && !isOrganizerOwner
  const isPrivatePreview = Boolean(
    tournament?.visibility === 'private' &&
      tournament.viewer_can_access_private_content !== true,
  )
  const activityLogsQuery = useInfiniteQuery({
    queryKey: ['tournament-activity-logs', idOrSlug, activityLogCategory, reloadKey],
    queryFn: ({ signal, pageParam }) => fetchTournamentActivityLogs(
      idOrSlug as string,
      activityLogCategory,
      { signal, token: authSession.token },
      pageParam,
    ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const currentPage = lastPage.meta?.current_page ?? 1
      const lastPageNumber = lastPage.meta?.last_page ?? currentPage
      return currentPage < lastPageNumber ? currentPage + 1 : undefined
    },
    enabled: Boolean(idOrSlug && activeTab === 'logs' && !isPrivatePreview),
  })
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
  const canSelfCheckInNow = canSelfCheckIn && hasCheckInWindowOpened && !isTournamentStarted
  const canRegisterToTournament = Boolean(
    authSession.isAuthenticated &&
      authSession.capabilities.can_access_member_surface &&
      !tournament?.viewer_player?.id &&
      tournamentStatusKey !== 'registration_closed' &&
      tournamentStatusKey !== 'ongoing' &&
      !isTournamentHistorical,
  )
  const registrationFeeAmountBz = Number(tournament?.registration?.fee_amount ?? 0)
  const registrationFeeLabel = Number.isFinite(registrationFeeAmountBz) && registrationFeeAmountBz > 0
    ? `${registrationFeeAmountBz.toFixed(2)} BZ`
    : null
  const viewerAccessMessage = useMemo(() => {
    if (isOrganizerOwner) {
      if (!canRegisterToTournament) {
        return null
      }

      return tournament?.registration?.require_payment
        ? 'Organizer controls stay available. Paid registration deducts BZ from the player wallet.'
        : 'Organizer controls stay available. Register yourself if you also want to participate.'
    }

    if (isPrivatePreview && canRegisterToTournament) {
      return 'You can preview the overview. Join this private tournament to unlock brackets, standings, stations, and bladers.'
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
        : isTournamentStarted
          ? 'Check-in is closed for participation, but tournament details remain available in read-only mode.'
          : 'Check in when ready. Tournament details are already available in read-only mode.'
    }

    if (tournament?.viewer_player?.id && requiresViewerCheckIn) {
      return 'Check-in is still required for participation. Tournament details remain available in read-only mode.'
    }

    if (canRegisterToTournament) {
      return tournament?.registration?.require_payment
        ? registrationFeeLabel
          ? `Tournament details are open for viewing. Registration costs ${registrationFeeLabel} and is debited from your wallet when you register.`
          : 'Tournament details are open for viewing. Your wallet will be debited in BZ when you register.'
        : 'Tournament details are open for viewing. Register if you want to participate.'
    }

    if (!tournament?.viewer_player?.id) {
      if (isTournamentHistorical) {
        return 'This tournament is finished. Details remain available in read-only mode.'
      }

      if (tournamentStatusKey === 'registration_closed') {
        return 'Registration is closed for this tournament. Details remain available in read-only mode.'
      }

      if (isTournamentStarted) {
        return 'Registration is closed because this tournament has already started. Details remain available in read-only mode.'
      }
    }

    return null
  }, [
    canRegisterToTournament,
    canSelfCheckIn,
    checkInOpensAtLabel,
    hasCheckInWindowOpened,
    isTournamentStarted,
    isOrganizerOwner,
    isPrivatePreview,
    isTournamentHistorical,
    isWaitingForConfirmation,
    requiresViewerCheckIn,
    tournament?.registration?.require_payment,
    tournament?.viewer_player?.id,
    tournamentStatusKey,
    viewerPlayerStatusKey,
    registrationFeeLabel,
  ])
  // PRD-11-B: an organizer-created invite is a pending, paid, non-approval, non-check-in
  // entry the viewer owns — unambiguously awaiting the invitee's accept/decline.
  const canAcceptInvite = Boolean(
    tournament?.viewer_player?.id &&
      viewerPlayerStatusKey === 'pending' &&
      tournament?.registration?.require_payment === true &&
      tournament?.registration?.require_approval !== true &&
      tournament?.registration?.require_check_in !== true,
  )

  const hasPendingWithdrawalRequest = tournament?.viewer_player?.withdrawal_status === 'requested'

  // A registered player may back out before the tournament starts. checked_in_at
  // only blocks this when check-in is actually required; otherwise it's an
  // auto-stamped bookkeeping value (PRD-45). Hidden once a request is pending
  // (the cancel affordance shows instead).
  const canWithdrawFromTournament = Boolean(
    tournament?.viewer_player?.id &&
      !isTournamentStarted &&
      !hasPendingWithdrawalRequest &&
      (!requiresCheckIn || !viewerPlayerCheckedInAt),
  )

  const showViewerAccessCard = Boolean(
    viewerAccessMessage ||
      canSelfCheckIn ||
      canRegisterToTournament ||
      canAcceptInvite ||
      canWithdrawFromTournament ||
      hasPendingWithdrawalRequest ||
      (authSession.capabilities.can_access_admin_panel && !isOrganizerOwner && !tournament?.viewer_player?.id),
  )

  useEffect(() => {
    if (!idOrSlug || isPrivatePreview || !canLoadStandings || standings || isLoading) {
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
  }, [authSession.token, canLoadStandings, idOrSlug, isLoading, isPrivatePreview, standings])

  const playerNameById = useMemo(() => buildPlayerNameById(players), [players])
  const matchesGroupedByRound = useMemo(() => buildMatchesGroupedByRound(matches), [matches])
  const orderedRounds = useMemo(() => getOrderedRounds(rounds), [rounds])
  const tournamentTypeKey = normalizeFormatKey(tournament?.type?.name)
  const bracketFormatKey = tournamentTypeKey === 'double_stage' ? 'double_stage' : formatKey

  const isSingleElimination = bracketFormatKey === 'single_elimination'
  const isDoubleElimination = bracketFormatKey === 'double_elimination'
  const isEliminationFormat = isSingleElimination || isDoubleElimination

  const doubleEliminationLanes = useMemo(
    () => getDoubleEliminationLanes(orderedRounds),
    [orderedRounds],
  )
  const eliminationPodium = useMemo(
    () =>
      getEliminationPodium(players, matches, tournament?.winner_player_id, {
        allowPlayerFinalRank: tournamentTypeKey !== 'double_stage',
      }),
    [matches, players, tournament?.winner_player_id, tournamentTypeKey],
  )
  const eliminationStandingsRows = useMemo(
    () => getEliminationStandingsRows(players, eliminationPodium, isEliminationFormat),
    [eliminationPodium, isEliminationFormat, players],
  )

  const playersCount = tournament?.players_count ?? players.length
  const maxPlayers = tournament?.max_players ?? null
  const canAddGuestBlader = Boolean(
    isOrganizerOwner &&
      (tournamentStatusKey === 'draft' ||
        tournamentStatusKey === 'registration_open' ||
        tournamentStatusKey === 'registration_closed') &&
      rounds.length === 0 &&
      matches.length === 0,
  )
  const canRemoveBladers = canAddGuestBlader
  const isGuestRosterFull = Boolean(
    maxPlayers && maxPlayers > 0 && playersCount >= maxPlayers,
  )
  const formatLabel = formatLabelFromKey(tournament?.format?.name || formatKey)
  const tournamentTypeLabel = tournament?.type?.name
    ? formatLabelFromKey(tournament.type.name)
    : null
  const bracketTypeLabel =
    tournamentTypeKey === 'double_stage'
      ? tournamentTypeLabel ?? formatLabel
      : formatLabel
  const groupStageLabel =
    tournamentTypeKey === 'double_stage' && tournament?.double_stage_settings?.group_stage_format?.name
      ? formatLabelFromKey(tournament.double_stage_settings.group_stage_format.name)
      : null
  const categoryLabel = tournament?.category?.name
    ? formatLabelFromKey(tournament.category.name)
    : null
  const organizerLabel = useMemo(() => {
    const bladerName = tournament?.organizer_user?.blader_name?.trim()
    if (bladerName) {
      return bladerName
    }

    const fullName = [
      tournament?.organizer_user?.first_name?.trim(),
      tournament?.organizer_user?.last_name?.trim(),
    ]
      .filter((part): part is string => Boolean(part))
      .join(' ')
      .trim()

    return fullName || null
  }, [
    tournament?.organizer_user?.blader_name,
    tournament?.organizer_user?.first_name,
    tournament?.organizer_user?.last_name,
  ])
  const cityLabel = tournament?.city?.name?.trim() || null
  const registrationTypeLabel = tournament?.registration?.registration_type
    ? formatLabelFromKey(tournament.registration.registration_type)
    : null
  const feeTypeLabel = tournament?.registration?.fee_type
    ? formatLabelFromKey(tournament.registration.fee_type)
    : null
  const checkInModeLabel = requiresCheckIn
    ? checkInAdminOnly
      ? 'Organizer confirms check-in'
      : 'Self check-in'
    : 'Not required'
  const statusLabel = tournament?.status ? formatLabelFromKey(tournament.status) : 'Draft'
  const scheduleLabel = formatScheduleRange(tournament?.starts_at, tournament?.ends_at)
  const isTournamentOngoing = tournamentStatusKey === 'ongoing'
  const canStartTournament = Boolean(
    canManageTournament &&
      authSession.token &&
      !isTournamentOngoing &&
      normalizeFormatKey(tournament?.status) !== 'completed' &&
      normalizeFormatKey(tournament?.status) !== 'cancelled',
  )
  const showEditButton = Boolean(
    canManageTournament &&
      idOrSlug,
  )
  const canDeleteTournament = Boolean(
    idOrSlug &&
      authSession.token &&
      // A child profile is a normal player: never expose organizer delete (PRD-44).
      !isChildProfileActive(authSession) &&
      tournament?.viewer_can_delete === true,
  )

  const tabs: TournamentDetailTabOption[] = useMemo(() => {
    const nextTabs: TournamentDetailTabOption[] = [
      { id: 'overview', label: 'Overview' },
      { id: 'bracket', label: 'Bracket', isRestricted: isPrivatePreview },
      { id: 'standings', label: 'Standings', isRestricted: isPrivatePreview },
      { id: 'stations', label: 'Stations', isRestricted: isPrivatePreview },
      { id: 'players', label: 'Bladers', isRestricted: isPrivatePreview },
      { id: 'logs', label: 'Logs', isRestricted: isPrivatePreview },
    ]

    if (canManageTournament) {
      nextTabs.push({ id: 'confirmations', label: 'Confirmations' })
    }

    return nextTabs
  }, [canManageTournament, isPrivatePreview])

  useEffect(() => {
    if (!isPrivatePreview) {
      setPrivateAccessNotice(null)
      return
    }

    if (activeTab === 'overview') {
      return
    }

    setPrivateAccessNotice('Join this private tournament to view brackets, standings, stations, bladers, and logs.')
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('tab')
      return next
    }, { replace: true })
  }, [activeTab, isPrivatePreview, setSearchParams])

  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'confirmations' && !canManageTournament) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        next.delete('tab')
        return next
      }, { replace: true })
    }
  }, [activeTab, canManageTournament, setSearchParams])

  const latestRoundNumber = rounds.length > 0 ? Math.max(...rounds.map((round) => round.round_number)) : 0
  const latestRoundMatches = matches.filter(
    (match) => (match.round?.round_number ?? 0) === latestRoundNumber,
  )
  const latestRoundAllDone =
    latestRoundMatches.length > 0 &&
    latestRoundMatches.every((match) => {
      const status = resolveMatchStatusKey(match)
      return status === 'completed' || status === 'bye'
    })
  const configuredSwissTotalRounds = tournament?.swiss_settings?.total_rounds ?? null
  const canAutoGenerateSwissNextRound = Boolean(
    canManageTournament &&
      idOrSlug &&
      authSession.token &&
      formatKey === 'swiss' &&
      isTournamentOngoing &&
      rounds.length > 0 &&
      (configuredSwissTotalRounds === null || rounds.length < configuredSwissTotalRounds) &&
      latestRoundAllDone,
  )
  const hasDoubleStageFinalsGenerated = rounds.some((round) => {
    const bracketType = normalizeFormatKey(round.bracket_type)
    return (
      round.group_number == null &&
      (bracketType === 'single_elimination' || bracketType === 'double_elimination')
    )
  })
  const scoreableMatches = matches.filter(
    (match) =>
      match.is_bye !== true &&
      match.participant1_id !== null &&
      match.participant1_id !== undefined &&
      match.participant2_id !== null &&
      match.participant2_id !== undefined,
  )
  const allMatchesDone =
    matches.length > 0 && scoreableMatches.every((match) => {
      const status = resolveMatchStatusKey(match)
      return status === 'completed'
    })
  const swissRoundsCount = rounds.filter(
    (round) => round.group_number == null && normalizeFormatKey(round.bracket_type) === 'swiss',
  ).length
  const isPureSwiss = !isDoubleStage && formatKey === 'swiss'
  const swissFullyGenerated =
    !isPureSwiss ||
    (configuredSwissTotalRounds !== null && swissRoundsCount >= configuredSwissTotalRounds)
  const canEndTournament = Boolean(
    canManageTournament &&
      idOrSlug &&
      authSession.token &&
      isTournamentOngoing &&
      allMatchesDone &&
      swissFullyGenerated &&
      (!isDoubleStage || hasDoubleStageFinalsGenerated),
  )
  const canStartDoubleStageFinals = Boolean(
    canManageTournament &&
      idOrSlug &&
      authSession.token &&
      isDoubleStage &&
      isTournamentOngoing &&
      allMatchesDone &&
      !hasDoubleStageFinalsGenerated,
  )
  const autoSwissAdvanceKey = canAutoGenerateSwissNextRound
    ? `swiss:${idOrSlug}:${rounds.length}:${matches.length}:${latestRoundNumber}`
    : null

  const refreshTournamentBundleAfterMutation = useCallback(async () => {
    if (!idOrSlug) {
      return
    }

    const response = await fetchTournamentDetailBundle(idOrSlug, {
      token: authSession.token,
    })

    setTournament(response.tournament)
    setRounds(response.rounds)
    setMatches(response.matches)
    setStations(response.stations)
    setPlayers(response.players)
    setStandings(null)
    setStandingsErrorMessage(null)
  }, [authSession.token, idOrSlug])

  useEffect(() => {
    if (
      !canAutoGenerateSwissNextRound ||
      !autoSwissAdvanceKey ||
      !idOrSlug ||
      !authSession.token ||
      isGeneratingSwissRound
    ) {
      return
    }

    if (autoGenerationAttemptKeys.current.has(autoSwissAdvanceKey)) {
      return
    }

    autoGenerationAttemptKeys.current.add(autoSwissAdvanceKey)

    setIsGeneratingSwissRound(true)
    setGenerateSwissRoundError(null)

    void (async () => {
      try {
        await generateSwissNextRound(idOrSlug, authSession.token)
        await refreshTournamentBundleAfterMutation()
      } catch (error) {
        if (isMountedRef.current) {
          setGenerateSwissRoundError(resolveApiErrorMessage(error))
        }
      } finally {
        if (isMountedRef.current) {
          setIsGeneratingSwissRound(false)
        }
      }
    })()
  }, [
    authSession.token,
    autoSwissAdvanceKey,
    canAutoGenerateSwissNextRound,
    idOrSlug,
    isGeneratingSwissRound,
    refreshTournamentBundleAfterMutation,
  ])

  const matchReport = useTournamentMatchReport({
    idOrSlug,
    token: authSession.token,
    matches,
    setMatches,
    setPlayers,
    resolveErrorMessage: resolveApiErrorMessage,
    onAfterReport: refreshTournamentBundleAfterMutation,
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
      await refreshTournamentBundleAfterMutation()
    } catch (error) {
      setGenerateSwissRoundError(resolveApiErrorMessage(error))
    } finally {
      setIsGeneratingSwissRound(false)
    }
  }

  async function handleUpdateSwissRounds(totalRounds: number) {
    if (!idOrSlug || !authSession.token || isSavingSwissRounds) {
      return
    }

    setIsSavingSwissRounds(true)
    setSaveSwissRoundsError(null)
    setGenerateSwissRoundError(null)

    try {
      await updateTournamentSwissRounds(idOrSlug, totalRounds, authSession.token)
      await refreshTournamentBundleAfterMutation()
    } catch (error) {
      setSaveSwissRoundsError(resolveApiErrorMessage(error))
    } finally {
      setIsSavingSwissRounds(false)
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
      await refreshTournamentBundleAfterMutation()
    } catch (error) {
      setGenerateDoubleStageFinalsError(resolveApiErrorMessage(error))
    } finally {
      setIsGeneratingDoubleStageFinals(false)
    }
  }

  async function handleEndTournament() {
    if (!idOrSlug || !authSession.token || !canEndTournament || isEndingTournament) {
      return
    }

    setIsEndingTournament(true)
    setEndTournamentError(null)

    try {
      const response = await endTournament(idOrSlug, authSession.token)
      setTournament((current) => {
        if (!response) {
          return current
        }

        return current ? { ...current, ...response } : response
      })
    } catch (error) {
      setEndTournamentError(resolveApiErrorMessage(error))
    } finally {
      setIsEndingTournament(false)
    }
  }

  async function handleAssignMatchToStation(stationId: number, matchId: number) {
    if (
      !idOrSlug ||
      !authSession.token ||
      !canManageTournament ||
      assigningMatchToStation !== null
    ) {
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

  function handleStationDialogOpenChange(nextOpen: boolean) {
    if (isSavingStation || isDeletingStation) {
      return
    }

    setIsStationDialogOpen(nextOpen)

    if (!nextOpen) {
      setStationDialogErrorMessage(null)
      setEditingStation(null)
      setStationDialogMode('create')
    }
  }

  function openCreateStationDialog() {
    if (!canManageTournament) {
      return
    }

    setStationDialogMode('create')
    setEditingStation(null)
    setStationDialogErrorMessage(null)
    setIsStationDialogOpen(true)
  }

  function openEditStationDialog(station: TournamentStationResource) {
    if (!canManageTournament) {
      return
    }

    setStationDialogMode('edit')
    setEditingStation(station)
    setStationDialogErrorMessage(null)
    setIsStationDialogOpen(true)
  }

  async function handleSubmitStationDialog(input: TournamentStationDialogInput) {
    if (!idOrSlug || !authSession.token || !canManageTournament || isSavingStation) {
      return false
    }

    const currentMode = stationDialogMode
    const currentEditingStation = editingStation

    setIsSavingStation(true)
    setStationDialogErrorMessage(null)

    try {
      const savedStation =
        currentMode === 'edit' && currentEditingStation
          ? await updateTournamentStation(idOrSlug, currentEditingStation.id, input, authSession.token)
          : await createTournamentStation(idOrSlug, input, authSession.token)

      setStations((current) => {
        if (currentMode === 'edit') {
          return current
            .map((station) => (station.id === savedStation.id ? { ...station, ...savedStation } : station))
            .sort((left, right) => left.id - right.id)
        }

        return [...current, savedStation].sort((left, right) => left.id - right.id)
      })

      if (currentMode === 'create' && tournament?.auto_assign_stations) {
        try {
          const freshMatches = await fetchTournamentMatches(idOrSlug, authSession.token)
          setMatches(freshMatches)
        } catch {
          // Silently fall back — matches will sync on next page load
        }
      } else {
        setMatches((current) =>
          current.map((match) =>
            match.station_id === savedStation.id
              ? {
                  ...match,
                  station: {
                    id: savedStation.id,
                    name: savedStation.name ?? null,
                    is_active: savedStation.is_active ?? true,
                  },
                }
              : match,
          ),
        )
      }
      setIsStationDialogOpen(false)
      setEditingStation(null)
      setStationDialogMode('create')
      return true
    } catch (error) {
      setStationDialogErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsSavingStation(false)
    }
  }

  async function handleDeleteStation() {
    if (
      !idOrSlug ||
      !authSession.token ||
      !canManageTournament ||
      !editingStation ||
      isDeletingStation
    ) {
      return false
    }

    const stationToDelete = editingStation

    setIsDeletingStation(true)
    setStationDialogErrorMessage(null)

    try {
      await deleteTournamentStation(idOrSlug, stationToDelete.id, authSession.token)

      setStations((current) => current.filter((station) => station.id !== stationToDelete.id))
      setMatches((current) =>
        current.map((match) =>
          match.station_id === stationToDelete.id
            ? { ...match, station_id: null, station: null }
            : match,
        ),
      )
      setStationAssignErrors((current) => {
        const next = { ...current }
        delete next[stationToDelete.id]
        return next
      })
      setIsStationDialogOpen(false)
      setEditingStation(null)
      setStationDialogMode('create')
      return true
    } catch (error) {
      setStationDialogErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsDeletingStation(false)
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

  function openAddGuestDialog() {
    if (!canAddGuestBlader || isGuestRosterFull || isAddingGuest) {
      return
    }

    setGuestErrorMessage(null)
    setIsAddGuestDialogOpen(true)
  }

  function closeAddGuestDialog() {
    if (isAddingGuest) {
      return
    }

    setIsAddGuestDialogOpen(false)
    setGuestErrorMessage(null)
  }

  async function handleAddGuest(bladerName: string) {
    if (
      !idOrSlug ||
      !authSession.token ||
      !canAddGuestBlader ||
      isGuestRosterFull ||
      isAddingGuest
    ) {
      return false
    }

    setIsAddingGuest(true)
    setGuestErrorMessage(null)

    try {
      const guest = await addGuestTournamentPlayer(
        idOrSlug,
        {
          blader_name: bladerName,
          category_id: tournament?.category?.id ?? null,
        },
        authSession.token,
      )

      setPlayers((current) => [...current, guest])
      setTournament((current) =>
        current
          ? {
              ...current,
              players_count: (current.players_count ?? players.length) + 1,
            }
          : current,
      )
      setIsAddGuestDialogOpen(false)
      toast({
        title: 'Guest blader added',
        description: `${guest.display_name ?? bladerName.trim()} can now join this tournament.`,
        variant: 'success',
      })

      return true
    } catch (error) {
      setGuestErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsAddingGuest(false)
    }
  }

  // PRD-28: player REQUESTS withdrawal (organizer approves); no instant removal. Allowed before
  // start and before check-in. A paid entry is refunded on approval (PRD-13).
  async function handleWithdrawTournament() {
    const playerId = tournament?.viewer_player?.id
    if (!idOrSlug || !authSession.token || !playerId || isWithdrawing) {
      return false
    }

    setIsWithdrawing(true)
    setRegisterErrorMessage(null)
    try {
      await requestTournamentWithdrawal(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsWithdrawing(false)
    }
  }

  // PRD-28: player cancels their own still-pending withdrawal request.
  async function handleCancelWithdrawalRequest() {
    const playerId = tournament?.viewer_player?.id
    if (!idOrSlug || !authSession.token || !playerId || isWithdrawing) {
      return false
    }

    setIsWithdrawing(true)
    setRegisterErrorMessage(null)
    try {
      await cancelTournamentWithdrawalRequest(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsWithdrawing(false)
    }
  }

  // PRD-28: organizer approves/declines a player's pending withdrawal request.
  async function handleApproveWithdrawal(playerId: number) {
    if (!idOrSlug || !authSession.token || !canRemoveBladers) {
      return false
    }
    try {
      await approveTournamentWithdrawal(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    }
  }

  async function handleDeclineWithdrawal(playerId: number) {
    if (!idOrSlug || !authSession.token) {
      return false
    }
    try {
      await declineTournamentWithdrawal(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    }
  }

  // PRD-34: organizer refunds a blader's fee while keeping them registered.
  async function handleRefundPlayer(playerId: number) {
    if (!idOrSlug || !authSession.token || !canRemoveBladers) {
      return false
    }
    try {
      await refundTournamentPlayer(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    }
  }

  // PRD-11-B: invited user accepts (charges self) or declines (self-withdraw) an
  // organizer-created invite of their own profile.
  async function handleAcceptInvite() {
    const playerId = tournament?.viewer_player?.id
    if (!idOrSlug || !authSession.token || !playerId || isAcceptingInvite) {
      return false
    }

    setIsAcceptingInvite(true)
    setRegisterErrorMessage(null)
    try {
      await acceptTournamentInvite(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsAcceptingInvite(false)
    }
  }

  async function handleDeclineInvite() {
    const playerId = tournament?.viewer_player?.id
    if (!idOrSlug || !authSession.token || !playerId || isAcceptingInvite) {
      return false
    }

    setIsAcceptingInvite(true)
    setRegisterErrorMessage(null)
    try {
      // PRD-28: declining routes through the withdrawal-request flow (self-delete removed).
      await requestTournamentWithdrawal(idOrSlug, playerId, authSession.token)
      setReloadKey((current) => current + 1)
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
    } finally {
      setIsAcceptingInvite(false)
    }
  }

  async function handleRegisterTournament() {
    if (!idOrSlug || !authSession.token || !canRegisterToTournament || isRegisteringTournament) {
      return false
    }

    setIsRegisteringTournament(true)
    setRegisterErrorMessage(null)
    setConfirmErrorMessage(null)

    try {
      const response = await registerTournament(idOrSlug, authSession.token)
      const nextStatus = response?.status?.trim().toLowerCase()
      const fallbackStatus = tournament?.registration?.require_check_in ? 'pending' : 'active'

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
      return true
    } catch (error) {
      setRegisterErrorMessage(resolveApiErrorMessage(error))
      return false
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
    if (!idOrSlug || !authSession.token || !canManageTournament || confirmingPlayerId === player.id) {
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

    if (shouldCheckIn && isTournamentStarted) {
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
    if (!canRemoveBladers) {
      return
    }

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

  async function handleApprovePlayer(player: TournamentPlayerResource) {
    if (!idOrSlug || !authSession.token || actioningPlayerId !== null) {
      return
    }

    setActioningPlayerId(player.id)
    try {
      const updated = await (player.status === 'pending'
        ? approveTournamentPlayer(idOrSlug, player.id, authSession.token)
        : Promise.reject(new Error('Only pending players can be approved.')))
      setPlayers((current) => current.map((row) => (row.id === updated.id ? updated : row)))
    } catch (error) {
      setDeleteErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setActioningPlayerId(null)
    }
  }

  async function handleDeclinePlayer(player: TournamentPlayerResource) {
    if (!idOrSlug || !authSession.token || actioningPlayerId !== null) {
      return
    }

    setActioningPlayerId(player.id)
    try {
      const updated = await declineTournamentPlayer(idOrSlug, player.id, authSession.token)
      setPlayers((current) => current.map((row) => (row.id === updated.id ? updated : row)))
    } catch (error) {
      setDeleteErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setActioningPlayerId(null)
    }
  }

  async function handleDeletePlayer() {
    if (
      !idOrSlug ||
      !authSession.token ||
      !canRemoveBladers ||
      !deleteTargetPlayer ||
      isDeletingPlayer
    ) {
      return
    }

    setIsDeletingPlayer(true)
    setDeleteErrorMessage(null)

    const playerToDelete = deleteTargetPlayer

    try {
      await deleteTournamentPlayer(idOrSlug, playerToDelete.id, authSession.token)
      setPlayers((current) => current.filter((player) => player.id !== playerToDelete.id))
      setTournament((current) =>
        current
          ? {
              ...current,
              players_count: Math.max(0, (current.players_count ?? players.length) - 1),
            }
          : current,
      )
      setDeleteTargetPlayer(null)

      if (playerToDelete.is_guest) {
        toast({
          title: 'Guest blader removed',
          description: `${playerToDelete.display_name ?? playerToDelete.guest_blader_name ?? 'Guest blader'} was removed from the tournament.`,
          variant: 'success',
        })
      }
    } catch (error) {
      setDeleteErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsDeletingPlayer(false)
    }
  }

  function openDeleteTournamentDialog() {
    if (!canDeleteTournament || isDeletingTournament) {
      return
    }

    setDeleteTournamentErrorMessage(null)
    setIsTournamentDeleteDialogOpen(true)
  }

  function handleTournamentDeleteDialogOpenChange(nextOpen: boolean) {
    if (isDeletingTournament) {
      return
    }

    setIsTournamentDeleteDialogOpen(nextOpen)

    if (!nextOpen) {
      setDeleteTournamentErrorMessage(null)
    }
  }

  async function handleDeleteTournament() {
    if (!idOrSlug || !authSession.token || !canDeleteTournament || isDeletingTournament) {
      return
    }

    setIsDeletingTournament(true)
    setDeleteTournamentErrorMessage(null)

    try {
      await deleteTournament(idOrSlug, authSession.token)
      navigate(routePaths.tournaments, { replace: true })
    } catch (error) {
      setDeleteTournamentErrorMessage(resolveApiErrorMessage(error))
    } finally {
      setIsDeletingTournament(false)
    }
  }

  return {
    activeTab,
    tabs,
    setActiveTab,
    pageState: {
      isLoading,
      errorMessage,
      privateAccessNotice,
    },
    alerts: {
      startErrorMessage,
      endTournamentError,
      registerErrorMessage,
      confirmErrorMessage,
    },
    header: {
      idOrSlug,
      title: tournament?.title || 'Tournament',
      playersCount,
      maxPlayers,
      typeLabel: formatLabel,
      statusLabel,
      isPrivate: tournament?.visibility === 'private',
      scheduleLabel,
      isOrganizerOwner: canManageTournament,
      isSupervising: isSupervisingTournament,
      canDeleteTournament,
      isDeletingTournament,
      showEditButton,
      isStartingTournament,
      isTournamentOngoing,
      canStartTournament,
      canEndTournament,
      isEndingTournament,
      onOpenDeleteDialog: openDeleteTournamentDialog,
      onStartTournament: handleStartTournament,
      onEndTournament: handleEndTournament,
    },
    deleteDialog: {
      open: isTournamentDeleteDialogOpen,
      title: tournament?.title || 'Tournament',
      deleteErrorMessage: deleteTournamentErrorMessage,
      isDeletingTournament,
      onOpenChange: handleTournamentDeleteDialogOpenChange,
      onDeleteTournament: handleDeleteTournament,
    },
    viewerAccess: {
      show: showViewerAccessCard,
      viewerAccessMessage,
      showAdminCannotRegisterNote:
        authSession.capabilities.can_access_admin_panel &&
        !canRegisterToTournament &&
        !isOrganizerOwner &&
        !tournament?.viewer_player?.id,
      requiresPayment: tournament?.registration?.require_payment === true,
      feeAmountBz: tournament?.registration?.fee_amount ?? null,
      canSelfCheckIn,
      canSelfCheckInNow,
      hasCheckInWindowOpened,
      checkInOpensAtLabel,
      isTournamentStarted,
      isCheckingInTournament,
      onSelfCheckInTournament: handleSelfCheckInTournament,
      canRegisterToTournament,
      isRegisteringTournament,
      registerErrorMessage,
      onRegisterTournament: handleRegisterTournament,
      canWithdrawFromTournament,
      isWithdrawing,
      onWithdrawTournament: handleWithdrawTournament,
      onCancelWithdrawalRequest: handleCancelWithdrawalRequest,
      withdrawalStatus: tournament?.viewer_player?.withdrawal_status ?? 'none',
      canAcceptInvite,
      isAcceptingInvite,
      onAcceptInvite: handleAcceptInvite,
      onDeclineInvite: handleDeclineInvite,
    },
    overview: {
      title: tournament?.title || 'Tournament',
      summary: tournament?.summary?.trim() || null,
      description: tournament?.description?.trim() || null,
      bannerUrl: tournament?.banner_url ?? null,
      statusLabel,
      formatLabel,
      typeLabel: tournamentTypeLabel,
      scheduleLabel,
      playersCount,
      maxPlayers,
      categoryLabel,
      groupStageLabel,
      cityLabel,
      organizerLabel,
      registrationTypeLabel,
      feeTypeLabel,
      feeAmountLabel: registrationFeeLabel,
      requiresPayment: tournament?.registration?.require_payment === true,
      requiresCheckIn,
      checkInModeLabel,
    },
    bracket: {
      formatKey: bracketFormatKey,
      typeLabel: bracketTypeLabel,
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
      isOrganizerOwner: canManageTournament,
      isTournamentOngoing,
      swissSettings: tournament?.swiss_settings ?? null,
      reportingMatchId: matchReport.reportingMatchId,
      onOpenMatchReportModal: matchReport.openMatchReportModal,
      isGeneratingSwissRound,
      generateSwissRoundError,
      isSavingSwissRounds,
      saveSwissRoundsError,
      onSaveSwissRounds: handleUpdateSwissRounds,
      onGenerateSwissNextRound: handleGenerateSwissNextRound,
      isGeneratingDoubleStageFinals,
      generateDoubleStageFinalsError,
      onGenerateDoubleStageFinals: handleGenerateDoubleStageFinals,
      canStartDoubleStageFinals,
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
      isOrganizerOwner: canManageTournament,
      isTournamentOngoing,
      isStationDialogOpen,
      stationDialogMode,
      editingStation,
      isSavingStation,
      isDeletingStation,
      stationDialogErrorMessage,
      assigningMatchToStation,
      stationAssignErrors,
      onOpenCreateStationDialog: openCreateStationDialog,
      onOpenEditStationDialog: openEditStationDialog,
      onStationDialogOpenChange: handleStationDialogOpenChange,
      onSubmitStationDialog: handleSubmitStationDialog,
      onDeleteStation: handleDeleteStation,
      onAssignMatchToStation: handleAssignMatchToStation,
    },
    playersTab: {
      players,
      tournamentStatusKey,
      // Management actions (approve/decline join, seed reassignment) available to supervisors;
      // money actions (refund, removal, withdrawal approve/decline) stay owner-only.
      canManage: canManageTournament,
      isOrganizerOwner,
      canRemoveBladers,
      isRandomizingSeeds,
      randomizeSeedsError,
      onRandomizeSeeds: handleRandomizeSeeds,
      canAddGuestBlader,
      isGuestRosterFull,
      playersCount,
      maxPlayers,
      isAddGuestDialogOpen,
      isAddingGuest,
      guestErrorMessage,
      tournamentCategoryLabel: categoryLabel,
      onOpenAddGuestDialog: openAddGuestDialog,
      onCloseAddGuestDialog: closeAddGuestDialog,
      onAddGuest: handleAddGuest,
      deleteTargetPlayer,
      isDeletingPlayer,
      deleteErrorMessage,
      onOpenDeletePlayerDialog: openDeletePlayerDialog,
      onCloseDeletePlayerDialog: closeDeletePlayerDialog,
      onDeletePlayer: handleDeletePlayer,
      actioningPlayerId,
      onApprovePlayer: handleApprovePlayer,
      onDeclinePlayer: handleDeclinePlayer,
      onApproveWithdrawal: (player: TournamentPlayerResource) => {
        setActioningPlayerId(player.id)
        void handleApproveWithdrawal(player.id).finally(() => setActioningPlayerId(null))
      },
      onDeclineWithdrawal: (player: TournamentPlayerResource) => {
        setActioningPlayerId(player.id)
        void handleDeclineWithdrawal(player.id).finally(() => setActioningPlayerId(null))
      },
      onRefundPlayer: (player: TournamentPlayerResource) => {
        setActioningPlayerId(player.id)
        void handleRefundPlayer(player.id).finally(() => setActioningPlayerId(null))
      },
    },
    logs: {
      logs: activityLogsQuery.data?.pages.flatMap((page) => page.data) ?? [],
      category: activityLogCategory,
      isLoading: activityLogsQuery.isLoading,
      isLoadingMore: activityLogsQuery.isFetchingNextPage,
      hasMore: activityLogsQuery.hasNextPage,
      errorMessage: activityLogsQuery.error
        ? resolveApiErrorMessage(activityLogsQuery.error)
        : null,
      onCategoryChange: setActivityLogCategory,
      onRetry: () => {
        void activityLogsQuery.refetch()
      },
      onLoadMore: () => {
        void activityLogsQuery.fetchNextPage()
      },
    },
    confirmations: {
      players,
      requiresCheckIn,
      checkInAdminOnly,
      confirmingPlayerId,
      hasCheckInWindowOpened,
      isTournamentStarted,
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

function resolveDetailTab(value: string | null): DetailTab {
  switch (value) {
    case 'bracket':
    case 'standings':
    case 'stations':
    case 'players':
    case 'logs':
    case 'confirmations':
      return value
    default:
      return 'overview'
  }
}
