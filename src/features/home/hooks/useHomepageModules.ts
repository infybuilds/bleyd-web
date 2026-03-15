import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import * as QRCode from 'qrcode'

import {
  acceptHomepageDuel,
  appealIncidentReport,
  cancelHomepageDuel,
  concedeIncidentReport,
  createHomepageDuelChallenge,
  declineHomepageDuel,
  endHomepageDuel,
  fetchHomepageCurrentDuel,
  openHomepageDuelStream,
  fetchHomepageTopBladers,
  fetchHomepageTournaments,
  reportHomepageDuelIncident,
  requestHomepageDuelInvite,
  submitHomepageDuelResult,
  type DuelResource,
} from '../services/homepageService'
import {
  isAdminOrModeratorRole,
  isDuelEligibleRole,
  isGuestRole,
} from '../policies/homeRolePolicy'
import type {
  HomeNotificationItem,
  HomeRole,
  HomeViewer,
  ModuleState,
  TopBlader,
  TournamentListItem,
} from '../types/homepage'
import { useAppSelector, useAppDispatch } from '../../../store/hooks'
import { setCurrentDuel, clearCurrentDuel } from '../../../store/slices/duelSlice'

type StartDuelResult =
  | { kind: 'opened'; message: string }
  | { kind: 'restricted'; message: string }
  | { kind: 'error'; message: string }

type DuelSeat = 'challenged' | 'challenger' | 'unknown'
type DuelOutcome = 'win' | 'loss' | 'voided' | 'unknown'

type HomepageModulesOptions = {
  role: HomeRole
  authToken: string | null
  preferredRankingBoardId?: string
  shouldLoadTopBladers?: boolean
  actorDisplayName?: string | null
  actorUserId?: number | null
}

const DUEL_CANCEL_GRACE_SECONDS = 150
const DUEL_ACTIVE_POLL_INTERVAL_MS = 5000
const ACTIVE_DUEL_STATUSES: ReadonlySet<DuelResource['status']> = new Set([
  'pending',
  'ready',
  'ongoing',
  'finalizing',
])
const INACTIVE_DUEL_STATUSES: ReadonlySet<DuelResource['status']> = new Set([
  'game_over',
  'invalid',
  'reported',
  'cancelled',
  'declined',
])

function createModuleState<T>(data: T): ModuleState<T> {
  return { status: 'idle', data, source: 'api' }
}

function normalizeComparableName(value?: string | null) {
  return value?.trim().toLowerCase() ?? ''
}

function resolveDuelSeat(
  duel: DuelResource,
  actorDisplayName?: string | null,
  actorUserId?: number | null,
): DuelSeat {
  if (typeof actorUserId === 'number' && actorUserId > 0) {
    if (actorUserId === duel.user_id) {
      return 'challenged'
    }

    if (actorUserId === duel.challenger_id) {
      return 'challenger'
    }
  }

  const actor = normalizeComparableName(actorDisplayName)
  if (!actor) {
    return 'unknown'
  }

  const challengedCandidates = [
    normalizeComparableName(duel.user?.username),
    normalizeComparableName(duel.user?.name),
  ]
  if (challengedCandidates.includes(actor)) {
    return 'challenged'
  }

  const challengerCandidates = [
    normalizeComparableName(duel.challenger?.username),
    normalizeComparableName(duel.challenger?.name),
  ]
  if (challengerCandidates.includes(actor)) {
    return 'challenger'
  }

  return 'unknown'
}

function parseDateMs(value?: string | null) {
  if (!value) {
    return null
  }

  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? null : timestamp
}

function getElapsedDuelSeconds(duel: DuelResource | null, nowMs: number): number {
  if (!duel || duel.status !== 'ongoing') return 0
  const startedMs = parseDateMs(duel.started_at)
  if (startedMs === null) return 0
  return Math.max(0, Math.floor((nowMs - startedMs) / 1000))
}

function formatElapsed(seconds: number) {
  const safeSeconds = Math.max(0, seconds)
  const minutes = Math.floor(safeSeconds / 60)
  const remainingSeconds = safeSeconds % 60

  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

function getActiveDuelStatusMessage(
  duel: DuelResource,
  seat: DuelSeat,
) {
  if (duel.status === 'pending' && seat === 'challenger') {
    return 'You already sent a duel challenge. Wait for your opponent to accept.'
  }

  if (duel.status === 'pending' && seat === 'challenged') {
    return 'You have an incoming duel invite. Accept or decline it first.'
  }

  if (duel.status === 'ready') {
    return 'Your duel is ready. The battle is starting.'
  }

  if (duel.status === 'ongoing') {
    return 'Your duel is already ongoing.'
  }

  if (duel.status === 'finalizing') {
    return 'This duel is in result confirmation. Complete it before starting a new duel.'
  }

  return 'You already have an active duel.'
}

function resolveActorOutcome(
  duel: DuelResource,
  seat: DuelSeat,
  actorUserId?: number | null,
): DuelOutcome {
  if (duel.status !== 'game_over') {
    return 'unknown'
  }

  if (typeof actorUserId === 'number' && actorUserId > 0) {
    if ((duel.winner_user_id ?? null) === actorUserId) {
      return 'win'
    }

    if ((duel.loser_user_id ?? null) === actorUserId) {
      return 'loss'
    }
  }

  if (seat === 'challenger') {
    if ((duel.winner_user_id ?? null) === duel.challenger_id) {
      return 'win'
    }

    if ((duel.loser_user_id ?? null) === duel.challenger_id) {
      return 'loss'
    }

    return 'unknown'
  }

  if (seat === 'challenged') {
    if ((duel.winner_user_id ?? null) === duel.user_id) {
      return 'win'
    }

    if ((duel.loser_user_id ?? null) === duel.user_id) {
      return 'loss'
    }

    return 'unknown'
  }

  return 'unknown'
}

function resolveOpponentDisplayName(
  duel: DuelResource,
  seat: DuelSeat,
) {
  if (seat === 'challenger') {
    return duel.user?.username ?? duel.user?.name ?? 'other player'
  }

  if (seat === 'challenged') {
    return duel.challenger?.username ?? duel.challenger?.name ?? 'other player'
  }

  return duel.user?.username
    ?? duel.user?.name
    ?? duel.challenger?.username
    ?? duel.challenger?.name
    ?? 'other player'
}

function duelOutcomeDismissedStorageKey(actorUserId?: number | null) {
  if (typeof actorUserId === 'number' && actorUserId > 0) {
    return `bleyd:duel:outcome:dismissed:${actorUserId}`
  }

  return 'bleyd:duel:outcome:dismissed:guest'
}

export function useHomepageModules({
  role,
  authToken,
  preferredRankingBoardId,
  shouldLoadTopBladers = true,
  actorDisplayName,
  actorUserId,
}: HomepageModulesOptions) {
  const isDuelStreamEnabled = String(import.meta.env.VITE_ENABLE_DUEL_STREAM ?? 'false').toLowerCase() === 'true'
  const isDuelActivePollingEnabled =
    String(import.meta.env.VITE_ENABLE_DUEL_ACTIVE_POLL ?? 'true').toLowerCase() === 'true'

  const [tournamentState, setTournamentState] = useState<ModuleState<TournamentListItem[]>>(
    createModuleState([]),
  )
  const [topBladersState, setTopBladersState] = useState<ModuleState<TopBlader[]>>(
    createModuleState([]),
  )
  const [notificationsState, setNotificationsState] = useState<
    ModuleState<HomeNotificationItem[]>
  >(createModuleState([]))
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0)

  const [isStartDuelLoading, setIsStartDuelLoading] = useState(false)
  const [isStartDuelModalOpen, setIsStartDuelModalOpen] = useState(false)
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [inviteQrDataUrl, setInviteQrDataUrl] = useState<string | null>(null)
  const [inviteErrorMessage, setInviteErrorMessage] = useState<string | null>(null)
  const [opponentInviteCode, setOpponentInviteCode] = useState('')
  const [isInviteSubmitLoading, setIsInviteSubmitLoading] = useState(false)
  const [inviteSubmitMessage, setInviteSubmitMessage] = useState<string | null>(null)
  const [inviteSubmitMessageTone, setInviteSubmitMessageTone] = useState<
    'accent' | 'warning' | 'muted'
  >('muted')

  const dispatch = useAppDispatch()
  const currentDuel = useAppSelector((state) => state.duel.currentDuel)
  const [isIncomingDuelPopupOpen, setIsIncomingDuelPopupOpen] = useState(false)
  const [isIncomingDuelAcceptLoading, setIsIncomingDuelAcceptLoading] = useState(false)
  const [isIncomingDuelDeclineLoading, setIsIncomingDuelDeclineLoading] = useState(false)
  const [isDuelProgressActionLoading, setIsDuelProgressActionLoading] = useState(false)
  const [isDuelProgressExitLoading, setIsDuelProgressExitLoading] = useState(false)
  const [isDuelResultModalOpen, setIsDuelResultModalOpen] = useState(false)
  const [isDuelResultSubmitLoading, setIsDuelResultSubmitLoading] = useState(false)
  const [isDuelResultExitLoading, setIsDuelResultExitLoading] = useState(false)
  const [duelResultMessage, setDuelResultMessage] = useState<string | null>(null)
  const [isDuelResultMessageSticky, setIsDuelResultMessageSticky] = useState(false)
  const [duelResultMessageTone, setDuelResultMessageTone] = useState<
    'accent' | 'warning' | 'muted'
  >('muted')
  const [isDuelOutcomeModalOpen, setIsDuelOutcomeModalOpen] = useState(false)
  const [duelOutcomeDisplay, setDuelOutcomeDisplay] = useState<DuelOutcome>('unknown')
  const [duelOutcomeOpponentName, setDuelOutcomeOpponentName] = useState('other player')
  const [duelOutcomeVoidedMessageOverride, setDuelOutcomeVoidedMessageOverride] = useState<string | null>(null)
  const [duelOutcomeBattleId, setDuelOutcomeBattleId] = useState<number | null>(null)
  const [duelOutcomeCanReportOpponent, setDuelOutcomeCanReportOpponent] = useState(false)
  const [duelOutcomeReportMessage, setDuelOutcomeReportMessage] = useState<string | null>(null)
  const [duelOutcomeReportMessageTone, setDuelOutcomeReportMessageTone] = useState<
    'accent' | 'warning' | 'muted'
  >('muted')
  const [isDuelOutcomeReportLoading, setIsDuelOutcomeReportLoading] = useState(false)
  const [duelNowMs, setDuelNowMs] = useState(() => Date.now())

  const [duelFeedbackMessage, setDuelFeedbackMessage] = useState<string | null>(null)
  const [duelFeedbackTone, setDuelFeedbackTone] = useState<'accent' | 'warning' | 'muted'>(
    'muted',
  )

  const [isReportedBlockModalOpen, setIsReportedBlockModalOpen] = useState(false)
  const [reportedBlockReportId, setReportedBlockReportId] = useState<number | null>(null)
  const [isAppealLoading, setIsAppealLoading] = useState(false)
  const [isConcedeLoading, setIsConcedeLoading] = useState(false)
  const [reportedBlockMessage, setReportedBlockMessage] = useState<string | null>(null)
  const [reportedBlockMessageTone, setReportedBlockMessageTone] = useState<
    'accent' | 'warning' | 'muted'
  >('muted')

  const [isDuelResultReportLoading, setIsDuelResultReportLoading] = useState(false)

  const duelMessageTimeoutRef = useRef<number | null>(null)
  const duelProgressAutoOpenKeyRef = useRef<string | null>(null)
  const duelResultAutoOpenKeyRef = useRef<string | null>(null)
  const duelOutcomeAutoOpenKeyRef = useRef<string | null>(null)
  const duelOutcomeDismissedKeyRef = useRef<string | null>(null)
  const duelCompletedBattleIdRef = useRef<number | null>(null)
  const duelExitInitiatorBattleIdRef = useRef<number | null>(null)
  const duelInviteRequestSeqRef = useRef(0)
  const handleStartDuelRef = useRef<(() => Promise<StartDuelResult>) | null>(null)
  const pendingDuelDismissInFlightRef = useRef(false)
  const startDuelActionInFlightRef = useRef(false)

  const isDuelRoleEligible = isDuelEligibleRole(role)
  const currentDuelSeat = currentDuel
    ? resolveDuelSeat(currentDuel, actorDisplayName, actorUserId)
    : 'unknown'
  const duelElapsedSeconds = getElapsedDuelSeconds(currentDuel, duelNowMs)
  const hasCurrentActorSubmittedResult =
    currentDuel?.status === 'finalizing' && currentDuelSeat === 'challenger'
      ? Boolean(currentDuel.challenger_validated)
      : currentDuel?.status === 'finalizing' && currentDuelSeat === 'challenged'
        ? Boolean(currentDuel.winner_validated)
        : false
  const hasOpponentSubmittedResult =
    currentDuel?.status === 'finalizing' && currentDuelSeat === 'challenger'
      ? Boolean(currentDuel.winner_validated)
      : currentDuel?.status === 'finalizing' && currentDuelSeat === 'challenged'
        ? Boolean(currentDuel.challenger_validated)
        : false
  const duelOutcome = duelOutcomeDisplay
  const duelOutcomePointsDelta =
    currentDuel?.status === 'game_over' &&
    typeof currentDuel.actor_points_delta === 'number'
      ? currentDuel.actor_points_delta
      : null

  const persistDismissedDuelOutcomeKey = useCallback((dismissedKey: string) => {
    duelOutcomeDismissedKeyRef.current = dismissedKey
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          duelOutcomeDismissedStorageKey(actorUserId),
          dismissedKey,
        )
      } catch {
        // Ignore localStorage write errors.
      }
    }
  }, [actorUserId])

  useEffect(() => {
    if (typeof window === 'undefined') {
      duelOutcomeDismissedKeyRef.current = null
      return
    }

    try {
      duelOutcomeDismissedKeyRef.current = window.localStorage.getItem(
        duelOutcomeDismissedStorageKey(actorUserId),
      )
    } catch {
      duelOutcomeDismissedKeyRef.current = null
    }
  }, [actorUserId])

  const refreshCurrentDuelSnapshot = useCallback(async (options?: {
    signal?: AbortSignal
    silent?: boolean
  }): Promise<DuelResource | null> => {
    if (!isDuelRoleEligible || !authToken) {
      dispatch(clearCurrentDuel())
      return null
    }

    try {
      const envelope = await fetchHomepageCurrentDuel(authToken, options?.signal)
      const nextDuel = envelope.data.data
      const hasOpenReport = envelope.data.has_open_report ?? false
      const openReportId = envelope.data.open_report_id ?? null

      if (hasOpenReport && openReportId) {
        setReportedBlockReportId(openReportId)
      }

      if (nextDuel && (nextDuel.status === 'game_over' || nextDuel.status === 'invalid')) {
        const terminalKey = `${nextDuel.id}:${nextDuel.status}`
        if (duelOutcomeDismissedKeyRef.current === terminalKey) {
          dispatch(clearCurrentDuel())
          return null
        }
      }

      if (nextDuel) {
        dispatch(setCurrentDuel(nextDuel))
      } else {
        dispatch(clearCurrentDuel())
      }
      if (!options?.silent) {
        setInviteSubmitMessage(nextDuel ? 'Duel status synced.' : 'No active duel found.')
        setInviteSubmitMessageTone('muted')
      }
      return nextDuel
    } catch (error: unknown) {
      if (!options?.silent) {
        setInviteSubmitMessage(toReadableApiError(error, 'Unable to check duel status.'))
        setInviteSubmitMessageTone('warning')
      }
      return null
    }
  }, [authToken, dispatch, isDuelRoleEligible])

  const viewer: HomeViewer =
    isGuestRole(role)
      ? { role }
      : {
          role,
          displayName: undefined,
          points: undefined,
        }

  useEffect(() => {
    let cancelled = false

    startTransition(() => {
      setTournamentState((prev) => ({ ...prev, status: 'loading', errorMessage: undefined }))
    })

    void fetchHomepageTournaments()
      .then((result) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setTournamentState({
            status: 'success',
            data: result.data,
            source: result.source,
          })
        })
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setTournamentState({
            status: 'error',
            data: [],
            source: 'api',
            errorMessage:
              error instanceof Error ? error.message : 'Unable to load tournaments.',
          })
        })
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!shouldLoadTopBladers) {
      return
    }

    let cancelled = false

    startTransition(() => {
      setTopBladersState((prev) => ({
        ...prev,
        status: 'loading',
        errorMessage: undefined,
      }))
    })

    void fetchHomepageTopBladers(preferredRankingBoardId)
      .then((result) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setTopBladersState({
            status: 'success',
            data: result.data,
            source: result.source,
          })
        })
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setTopBladersState({
            status: 'error',
            data: [],
            source: 'api',
            errorMessage:
              error instanceof Error ? error.message : 'Unable to load top bladers.',
          })
        })
      })

    return () => {
      cancelled = true
    }
  }, [preferredRankingBoardId, shouldLoadTopBladers])

  useEffect(() => {
    // Notifications API is intentionally disabled in frontend for now.
    setNotificationsState({
      status: 'idle',
      data: [],
      source: 'api',
    })
    setNotificationUnreadCount(0)
  }, [role, authToken])

  useEffect(() => {
    if (!isDuelRoleEligible || !authToken) {
      dispatch(clearCurrentDuel())
      setIsIncomingDuelPopupOpen(false)
      duelProgressAutoOpenKeyRef.current = null
    }
  }, [authToken, dispatch, isDuelRoleEligible, refreshCurrentDuelSnapshot])

  useEffect(() => {
    if (
      currentDuel &&
      currentDuel.status === 'pending' &&
      resolveDuelSeat(currentDuel, actorDisplayName, actorUserId) === 'challenged'
    ) {
      setIsIncomingDuelPopupOpen(true)
      return
    }

    setIsIncomingDuelPopupOpen(false)
  }, [currentDuel, actorDisplayName, actorUserId])

  useEffect(() => {
    if (
      currentDuel &&
      (currentDuel.status === 'ready' || currentDuel.status === 'ongoing')
    ) {
      const autoOpenKey = `${currentDuel.id}:progress`
      if (duelProgressAutoOpenKeyRef.current !== autoOpenKey) {
        duelProgressAutoOpenKeyRef.current = autoOpenKey
        setIsStartDuelModalOpen(true)
      }

      return
    }

    duelProgressAutoOpenKeyRef.current = null
  }, [currentDuel])

  useEffect(() => {
    if (currentDuel?.status === 'finalizing') {
      const autoOpenKey = `${currentDuel.id}:${currentDuel.status}`
      if (duelResultAutoOpenKeyRef.current !== autoOpenKey) {
        duelResultAutoOpenKeyRef.current = autoOpenKey
        setIsDuelResultModalOpen(true)
      }

      setIsStartDuelModalOpen(false)
      setIsDuelOutcomeModalOpen(false)
      setDuelOutcomeVoidedMessageOverride(null)
      return
    }

    duelResultAutoOpenKeyRef.current = null
    setIsDuelResultModalOpen(false)
  }, [currentDuel?.id, currentDuel?.status])

  useEffect(() => {
    if (currentDuel?.status === 'game_over') {
      duelCompletedBattleIdRef.current = currentDuel.id
    }

    if (
      currentDuel?.status === 'game_over' ||
      currentDuel?.status === 'invalid'
    ) {
      if (
        currentDuel.status === 'invalid' &&
        duelCompletedBattleIdRef.current === currentDuel.id
      ) {
        dispatch(clearCurrentDuel())
        return
      }

      if (
        currentDuel.status === 'invalid' &&
        Number(currentDuel.result_conflict_count ?? 0) === 0 &&
        duelExitInitiatorBattleIdRef.current === currentDuel.id
      ) {
        persistDismissedDuelOutcomeKey(`${currentDuel.id}:${currentDuel.status}`)
        duelExitInitiatorBattleIdRef.current = null
        setIsStartDuelModalOpen(false)
        setIsDuelResultModalOpen(false)
        setIsDuelOutcomeModalOpen(false)
        dispatch(clearCurrentDuel())
        setDuelOutcomeVoidedMessageOverride(null)
        pushDuelFeedback(
          { kind: 'opened', message: 'You left the battle. This duel has now been voided.' },
          'muted',
        )
        return
      }

      const autoOpenKey = `${currentDuel.id}:${currentDuel.status}`
      if (duelOutcomeDismissedKeyRef.current === autoOpenKey) {
        duelOutcomeAutoOpenKeyRef.current = autoOpenKey
        return
      }

      if (duelOutcomeAutoOpenKeyRef.current !== autoOpenKey) {
        duelOutcomeAutoOpenKeyRef.current = autoOpenKey

        if (
          currentDuel.status === 'invalid' &&
          Number(currentDuel.result_conflict_count ?? 0) === 0
        ) {
          if (currentDuel.timed_out) {
            setDuelOutcomeVoidedMessageOverride(
              'This duel was automatically voided after 1 minute without a response.',
            )
          } else {
            setDuelOutcomeVoidedMessageOverride(
              `${resolveOpponentDisplayName(currentDuel, currentDuelSeat)} left the battle and the battle has now been voided.`,
            )
          }
        } else {
          setDuelOutcomeVoidedMessageOverride(null)
        }

        setDuelOutcomeDisplay(
          currentDuel.status === 'invalid'
            ? 'voided'
            : resolveActorOutcome(currentDuel, currentDuelSeat, actorUserId),
        )
        setDuelOutcomeOpponentName(resolveOpponentDisplayName(currentDuel, currentDuelSeat))
        setDuelOutcomeBattleId(currentDuel.id)
        setDuelOutcomeCanReportOpponent(
          currentDuel.status === 'invalid' && Boolean(currentDuel.can_report_opponent),
        )
        setDuelOutcomeReportMessage(null)
        setDuelOutcomeReportMessageTone('muted')
        setIsDuelOutcomeModalOpen(true)
      }

      setIsDuelResultModalOpen(false)
      setDuelResultMessage(null)
      setDuelResultMessageTone('muted')
      setIsDuelResultMessageSticky(false)
      return
    }

    duelOutcomeAutoOpenKeyRef.current = null
    duelExitInitiatorBattleIdRef.current = null
    setDuelOutcomeVoidedMessageOverride(null)
    if (currentDuel) {
      duelOutcomeDismissedKeyRef.current = null
    }
  }, [currentDuel, currentDuelSeat, actorUserId, persistDismissedDuelOutcomeKey])

  useEffect(() => {
    if (currentDuel?.status !== 'finalizing') {
      if (
        isDuelResultMessageSticky &&
        isDuelResultModalOpen &&
        currentDuel?.status !== 'game_over' &&
        currentDuel?.status !== 'invalid'
      ) {
        return
      }

      setDuelResultMessage(null)
      setDuelResultMessageTone('muted')
      setIsDuelResultMessageSticky(false)
      return
    }

    if (isDuelResultMessageSticky) {
      return
    }

    if (hasCurrentActorSubmittedResult) {
      setDuelResultMessage('Waiting for the other player to log their result.')
      setDuelResultMessageTone('accent')
      return
    }

    if (hasOpponentSubmittedResult) {
      setDuelResultMessage('Your opponent already logged a result. Submit yours to finalize.')
      setDuelResultMessageTone('muted')
      return
    }

    setDuelResultMessage(null)
    setDuelResultMessageTone('muted')
  }, [
    currentDuel?.id,
    currentDuel?.status,
    hasCurrentActorSubmittedResult,
    hasOpponentSubmittedResult,
    isDuelResultMessageSticky,
    isDuelResultModalOpen,
  ])

  useEffect(() => {
    if (!isDuelStreamEnabled || !isDuelRoleEligible || !authToken) {
      return
    }

    return openHomepageDuelStream(authToken, {
      onState: (payload) => {
        if (payload.has_open_report && payload.open_report_id) {
          setReportedBlockReportId(payload.open_report_id)
        }
        if (payload.data) {
          dispatch(setCurrentDuel(payload.data))
        } else {
          dispatch(clearCurrentDuel())
        }
      },
    })
  }, [authToken, isDuelRoleEligible, isDuelStreamEnabled])

  useEffect(() => {
    if (
      isDuelStreamEnabled ||
      !isDuelActivePollingEnabled ||
      !isDuelRoleEligible ||
      !authToken ||
      (!isStartDuelModalOpen && !isDuelResultModalOpen)
    ) {
      return
    }

    let cancelled = false

    const syncCurrentDuel = () => {
      if (cancelled) {
        return
      }

      void refreshCurrentDuelSnapshot({ silent: true })
    }

    syncCurrentDuel()
    const intervalId = window.setInterval(syncCurrentDuel, DUEL_ACTIVE_POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [
    authToken,
    isDuelActivePollingEnabled,
    isDuelRoleEligible,
    isDuelStreamEnabled,
    isStartDuelModalOpen,
    isDuelResultModalOpen,
    refreshCurrentDuelSnapshot,
  ])

  useEffect(() => {
    if (!currentDuel || INACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      setOpponentInviteCode('')
      clearDuelInviteSubmitState()
    }
  }, [currentDuel])

  useEffect(() => {
    if (!currentDuel || currentDuel.status !== 'ongoing') {
      return
    }

    setDuelNowMs(Date.now())

    const intervalId = window.setInterval(() => {
      setDuelNowMs(Date.now())
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [currentDuel])

  useEffect(() => {
    return () => {
      if (duelMessageTimeoutRef.current) {
        window.clearTimeout(duelMessageTimeoutRef.current)
      }
    }
  }, [])

  function pushDuelFeedback(
    result: StartDuelResult,
    tone: 'accent' | 'warning' | 'muted',
  ) {
    setDuelFeedbackMessage(result.message)
    setDuelFeedbackTone(tone)

    if (duelMessageTimeoutRef.current) {
      window.clearTimeout(duelMessageTimeoutRef.current)
    }

    duelMessageTimeoutRef.current = window.setTimeout(() => {
      setDuelFeedbackMessage(null)
      duelMessageTimeoutRef.current = null
    }, 4500)
  }

  function getStartDuelDisabledReason() {
    if (isAdminOrModeratorRole(role)) {
      return 'This role cannot start Duel actions.'
    }

    return undefined
  }

  function extractOpenReportId(error: unknown): number | null {
    if (!(error instanceof Error)) return null
    try {
      const parsed = JSON.parse(error.message) as {
        errors?: Record<string, string[] | string>
      }
      const raw = parsed.errors?.open_report_id
      if (Array.isArray(raw) && raw.length > 0) {
        const id = Number(raw[0])
        return Number.isFinite(id) && id > 0 ? id : null
      }
      if (typeof raw === 'string') {
        const id = Number(raw)
        return Number.isFinite(id) && id > 0 ? id : null
      }
    } catch {
      // Non-JSON payload — not a report block error.
    }
    return null
  }

  function toReadableApiError(error: unknown, fallback: string) {
    if (!(error instanceof Error)) {
      return fallback
    }

    const message = error.message.trim()
    if (!message) {
      return fallback
    }

    try {
      const parsed = JSON.parse(message) as {
        message?: string
        errors?: Record<string, string[] | string>
      }

      if (parsed.errors && typeof parsed.errors === 'object') {
        for (const value of Object.values(parsed.errors)) {
          if (Array.isArray(value) && value.length > 0) {
            return value[0] ?? fallback
          }

          if (typeof value === 'string' && value.trim()) {
            return value
          }
        }
      }

      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return parsed.message
      }
    } catch {
      // Non-JSON error payloads can be shown as-is.
    }

    return message
  }

  function clearDuelInviteSubmitState() {
    setInviteSubmitMessage(null)
    setInviteSubmitMessageTone('muted')
  }

  async function dismissPendingDuelOnModalClose() {
    if (
      !currentDuel ||
      currentDuel.status !== 'pending' ||
      pendingDuelDismissInFlightRef.current
    ) {
      return
    }

    const seat = resolveDuelSeat(currentDuel, actorDisplayName, actorUserId)
    if (seat !== 'challenger' && seat !== 'challenged') {
      return
    }

    pendingDuelDismissInFlightRef.current = true

    try {
      if (seat === 'challenger') {
        const duel = await cancelHomepageDuel(authToken, currentDuel.id)
        dispatch(setCurrentDuel(duel.data))
        pushDuelFeedback(
          { kind: 'opened', message: 'Duel invite cancelled.' },
          'muted',
        )
        return
      }

      const duel = await declineHomepageDuel(authToken, currentDuel.id)
      dispatch(setCurrentDuel(duel.data))
      pushDuelFeedback(
        { kind: 'opened', message: 'Duel invite declined.' },
        'muted',
      )
    } catch (error: unknown) {
      pushDuelFeedback(
        {
          kind: 'error',
          message: toReadableApiError(
            error,
            seat === 'challenger'
              ? 'Unable to cancel duel invite.'
              : 'Unable to decline duel invite.',
          ),
        },
        'warning',
      )
    } finally {
      pendingDuelDismissInFlightRef.current = false
      void refreshCurrentDuelSnapshot({ silent: true })
    }
  }

  function handleStartDuelModalOpenChange(open: boolean) {
    setIsStartDuelModalOpen(open)

    if (open) {
      void refreshCurrentDuelSnapshot({ silent: true })
      return
    }

    if (!open) {
      setOpponentInviteCode('')
      clearDuelInviteSubmitState()
      void dismissPendingDuelOnModalClose()
    }
  }

  function handleIncomingDuelPopupOpenChange(open: boolean) {
    setIsIncomingDuelPopupOpen(open)

    if (!open) {
      void dismissPendingDuelOnModalClose()
    }
  }

  function handleOpponentInviteCodeChange(value: string) {
    const compact = value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6)

    if (compact.length <= 3) {
      setOpponentInviteCode(compact)
      return
    }

    setOpponentInviteCode(`${compact.slice(0, 3)}-${compact.slice(3)}`)
  }

  async function handleStartDuel(): Promise<StartDuelResult> {
    if (startDuelActionInFlightRef.current || isStartDuelLoading) {
      return {
        kind: 'opened',
        message: 'Duel invite request already in progress.',
      }
    }

    if (isAdminOrModeratorRole(role)) {
      const result: StartDuelResult = {
        kind: 'restricted',
        message: 'This role is restricted from Duel actions.',
      }
      pushDuelFeedback(result, 'warning')
      return result
    }

    handleStartDuelModalOpenChange(true)
    if (currentDuel && ACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      const seat = resolveDuelSeat(currentDuel, actorDisplayName, actorUserId)
      setInviteSubmitMessage(getActiveDuelStatusMessage(currentDuel, seat))
      setInviteSubmitMessageTone('muted')

      return {
        kind: 'opened',
        message: 'Resuming current duel state.',
      }
    }

    const latestDuel = await refreshCurrentDuelSnapshot({ silent: true })

    if (reportedBlockReportId) {
      setIsStartDuelModalOpen(false)
      setIsReportedBlockModalOpen(true)
      return {
        kind: 'restricted',
        message: 'You have an open report.',
      }
    }

    if (latestDuel && ACTIVE_DUEL_STATUSES.has(latestDuel.status)) {
      const seat = resolveDuelSeat(latestDuel, actorDisplayName, actorUserId)
      setInviteSubmitMessage(getActiveDuelStatusMessage(latestDuel, seat))
      setInviteSubmitMessageTone('muted')

      return {
        kind: 'opened',
        message: 'Resuming current duel state.',
      }
    }

    const inviteRequestSeq = duelInviteRequestSeqRef.current + 1
    duelInviteRequestSeqRef.current = inviteRequestSeq
    setInviteCode(null)
    setInviteQrDataUrl(null)
    setInviteErrorMessage(null)
    clearDuelInviteSubmitState()
    setIsStartDuelLoading(true)
    startDuelActionInFlightRef.current = true

    try {
      const invite = await requestHomepageDuelInvite(authToken)
      const nextInviteCode = invite.data.invite_token?.trim() || null
      const qrPayload = invite.data.invite_url?.trim() || nextInviteCode

      if (!nextInviteCode) {
        throw new Error('Unable to generate your duel invite code.')
      }

      if (duelInviteRequestSeqRef.current !== inviteRequestSeq) {
        return {
          kind: 'opened',
          message: 'Duel invite refreshed.',
        }
      }

      setInviteCode(nextInviteCode)
      setIsStartDuelLoading(false)

      if (qrPayload) {
        // Generate QR asynchronously so the invite code appears instantly.
        void QRCode.toDataURL(qrPayload, {
          width: 196,
          margin: 1,
          errorCorrectionLevel: 'M',
        })
          .then((qrDataUrl) => {
            if (duelInviteRequestSeqRef.current !== inviteRequestSeq) {
              return
            }

            setInviteQrDataUrl(qrDataUrl)
          })
          .catch(() => {
            if (duelInviteRequestSeqRef.current !== inviteRequestSeq) {
              return
            }

            setInviteErrorMessage(
              'Invite code generated, but QR creation failed. You can still share your invite code.',
            )
          })
      }

      return {
        kind: 'opened',
        message: 'Duel invite ready.',
      }
    } catch (error: unknown) {
      const reportBlockId = extractOpenReportId(error)
      if (reportBlockId) {
        setReportedBlockReportId(reportBlockId)
        setIsStartDuelModalOpen(false)
        setIsReportedBlockModalOpen(true)
        return {
          kind: 'restricted',
          message: 'You have an open report.',
        }
      }

      const result: StartDuelResult = {
        kind: 'error',
        message: toReadableApiError(error, 'Unable to start Duel.'),
      }
      setInviteErrorMessage(result.message)
      return result
    } finally {
      startDuelActionInFlightRef.current = false
      if (duelInviteRequestSeqRef.current === inviteRequestSeq) {
        setIsStartDuelLoading(false)
      }
    }
  }

  handleStartDuelRef.current = handleStartDuel

  useEffect(() => {
    const isProgressMode = currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing'
    if (
      !isStartDuelModalOpen ||
      isProgressMode ||
      isStartDuelLoading ||
      startDuelActionInFlightRef.current ||
      isAdminOrModeratorRole(role) ||
      !authToken ||
      inviteCode ||
      inviteErrorMessage
    ) {
      return
    }

    if (currentDuel && ACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      return
    }

    void handleStartDuelRef.current?.()
  }, [
    isStartDuelModalOpen,
    isStartDuelLoading,
    inviteCode,
    inviteErrorMessage,
    authToken,
    role,
    currentDuel,
  ])

  async function handleSubmitOpponentInviteCode() {
    if (currentDuel && ACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      const seat = resolveDuelSeat(currentDuel, actorDisplayName, actorUserId)
      setInviteSubmitMessage(getActiveDuelStatusMessage(currentDuel, seat))
      setInviteSubmitMessageTone('muted')
      return
    }

    const inviteToken = opponentInviteCode.trim()

    if (!inviteToken) {
      setInviteSubmitMessage('Enter an invite code before sending the challenge.')
      setInviteSubmitMessageTone('warning')
      return
    }

    if (!/^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(inviteToken)) {
      setInviteSubmitMessage('Invite code must use the format XXX-XXX.')
      setInviteSubmitMessageTone('warning')
      return
    }

    if (inviteCode && inviteToken === inviteCode) {
      setInviteSubmitMessage('You cannot invite yourself. Enter another player code.')
      setInviteSubmitMessageTone('warning')
      return
    }

    setIsInviteSubmitLoading(true)

    try {
      const duel = await createHomepageDuelChallenge(authToken, { invite_token: inviteToken })
      dispatch(setCurrentDuel(duel.data))
      setInviteSubmitMessage('Duel challenge sent. Waiting for opponent response.')
      setInviteSubmitMessageTone('accent')
    } catch (error: unknown) {
      const reportBlockId = extractOpenReportId(error)
      if (reportBlockId) {
        setReportedBlockReportId(reportBlockId)
        setIsStartDuelModalOpen(false)
        setIsReportedBlockModalOpen(true)
        return
      }

      if (error instanceof Error && error.message.includes('active 1v1 duel challenge')) {
        void refreshCurrentDuelSnapshot({ silent: true })
      }
      setInviteSubmitMessage(
        toReadableApiError(error, 'Unable to send the duel challenge right now.'),
      )
      setInviteSubmitMessageTone('warning')
    } finally {
      setIsInviteSubmitLoading(false)
    }
  }

  async function handleAcceptIncomingDuel() {
    if (!currentDuel || currentDuel.status !== 'pending') {
      return
    }

    setIsIncomingDuelAcceptLoading(true)

    try {
      const duel = await acceptHomepageDuel(authToken, currentDuel.id)
      dispatch(setCurrentDuel(duel.data))
      setIsIncomingDuelPopupOpen(false)
      pushDuelFeedback(
        { kind: 'opened', message: 'Duel accepted. Battle is starting.' },
        'accent',
      )
    } catch (error: unknown) {
      pushDuelFeedback(
        {
          kind: 'error',
          message: toReadableApiError(error, 'Unable to accept duel invite.'),
        },
        'warning',
      )
    } finally {
      setIsIncomingDuelAcceptLoading(false)
    }
  }

  async function handleDeclineIncomingDuel() {
    if (!currentDuel || currentDuel.status !== 'pending') {
      return
    }

    setIsIncomingDuelDeclineLoading(true)

    try {
      const duel = await declineHomepageDuel(authToken, currentDuel.id)
      dispatch(setCurrentDuel(duel.data))
      setIsIncomingDuelPopupOpen(false)
      pushDuelFeedback(
        { kind: 'opened', message: 'Duel invite declined.' },
        'muted',
      )
    } catch (error: unknown) {
      pushDuelFeedback(
        {
          kind: 'error',
          message: toReadableApiError(error, 'Unable to decline duel invite.'),
        },
        'warning',
      )
    } finally {
      setIsIncomingDuelDeclineLoading(false)
    }
  }

  const duelProgressPrimaryLabel =
    currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing'
      ? duelElapsedSeconds < DUEL_CANCEL_GRACE_SECONDS
        ? isDuelProgressActionLoading ? 'Cancelling...' : 'Cancel Battle'
        : isDuelProgressActionLoading ? 'Ending...' : 'End Battle'
      : 'Duel'

  const isDuelProgressPrimaryDisabled =
    !currentDuel ||
    isDuelProgressActionLoading ||
    (currentDuel.status !== 'ready' && currentDuel.status !== 'ongoing')
  const isDuelProgressCloseConfirmationRequired =
    currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing'
  const duelProgressCloseWarningMessage =
    currentDuel?.status === 'ready'
      ? 'Are you sure? Closing will mean that the battle cannot proceed.'
      : 'If you close this duel, your duel will be voided.'

  const isDuelResultActionDisabled =
    !currentDuel ||
    currentDuel.status !== 'finalizing' ||
    isDuelResultSubmitLoading ||
    hasCurrentActorSubmittedResult
  const isDuelResultCloseConfirmationRequired =
    currentDuel?.status === 'finalizing' &&
    !hasCurrentActorSubmittedResult &&
    !hasOpponentSubmittedResult

  async function handleDuelProgressPrimaryAction() {
    if (!currentDuel || currentDuel.status !== 'ongoing') return
    if (isDuelProgressActionLoading) return

    setIsDuelProgressActionLoading(true)

    try {
      if (duelElapsedSeconds < DUEL_CANCEL_GRACE_SECONDS) {
        // Cancel battle
        const duel = await cancelHomepageDuel(authToken, currentDuel.id)
        dispatch(setCurrentDuel(duel.data))
        pushDuelFeedback({ kind: 'opened', message: 'Battle cancelled.' }, 'muted')
      } else {
        // End battle
        const duel = await endHomepageDuel(authToken, currentDuel.id)
        dispatch(setCurrentDuel(duel.data))
        pushDuelFeedback({ kind: 'opened', message: 'Duel ended. Log your result.' }, 'accent')
      }
    } catch (error: unknown) {
      pushDuelFeedback(
        { kind: 'error', message: toReadableApiError(error, 'Unable to update duel state.') },
        'warning',
      )
    } finally {
      setIsDuelProgressActionLoading(false)
    }
  }

  async function handleConfirmDuelProgressClose() {
    if (!currentDuel) {
      setIsStartDuelModalOpen(false)
      return true
    }

    if (!isDuelProgressCloseConfirmationRequired) {
      handleStartDuelModalOpenChange(false)
      return true
    }

    setIsDuelProgressExitLoading(true)

    try {
      const duel = await cancelHomepageDuel(authToken, currentDuel.id, { voidOnClose: true })
      dispatch(setCurrentDuel(duel.data))

      if (currentDuel.status === 'ready') {
        setIsStartDuelModalOpen(false)
        dispatch(clearCurrentDuel())
        pushDuelFeedback(
          { kind: 'opened', message: 'Duel closed. The battle cannot proceed.' },
          'muted',
        )
        return true
      }

      duelExitInitiatorBattleIdRef.current = currentDuel.id
      return true
    } catch (error: unknown) {
      pushDuelFeedback(
        {
          kind: 'error',
          message: toReadableApiError(error, 'Unable to leave battle right now.'),
        },
        'warning',
      )
      return false
    } finally {
      setIsDuelProgressExitLoading(false)
    }
  }

  function handleDuelResultModalOpenChange(open: boolean) {
    setIsDuelResultModalOpen(open)
  }

  async function handleConfirmDuelResultClose() {
    if (!currentDuel || currentDuel.status !== 'finalizing') {
      setIsDuelResultModalOpen(false)
      return true
    }

    if (!isDuelResultCloseConfirmationRequired) {
      setIsDuelResultModalOpen(false)
      return true
    }

    setIsDuelResultExitLoading(true)

    try {
      const duel = await cancelHomepageDuel(authToken, currentDuel.id, { forceEnd: true })
      duelExitInitiatorBattleIdRef.current = currentDuel.id
      dispatch(setCurrentDuel(duel.data))
      return true
    } catch (error: unknown) {
      setDuelResultMessage(
        toReadableApiError(error, 'Unable to leave battle right now.'),
      )
      setDuelResultMessageTone('warning')
      setIsDuelResultMessageSticky(true)
      return false
    } finally {
      setIsDuelResultExitLoading(false)
    }
  }

  function handleDuelOutcomeModalOpenChange(open: boolean) {
    setIsDuelOutcomeModalOpen(open)

    if (!open) {
      if (currentDuel && (currentDuel.status === 'game_over' || currentDuel.status === 'invalid')) {
        const dismissedKey = `${currentDuel.id}:${currentDuel.status}`
        persistDismissedDuelOutcomeKey(dismissedKey)
        dispatch(clearCurrentDuel())
      }
      setDuelOutcomeDisplay('unknown')
      setDuelOutcomeOpponentName('other player')
      setDuelOutcomeBattleId(null)
      setDuelOutcomeCanReportOpponent(false)
      setDuelOutcomeVoidedMessageOverride(null)
      setDuelOutcomeReportMessage(null)
      setDuelOutcomeReportMessageTone('muted')
      setIsDuelOutcomeReportLoading(false)
    }
  }

  async function handleSubmitDuelResult(result: 'win' | 'loss') {
    if (!currentDuel || currentDuel.status !== 'finalizing' || hasCurrentActorSubmittedResult) {
      return
    }

    setIsDuelResultMessageSticky(false)
    setIsDuelResultSubmitLoading(true)

    try {
      const duel = await submitHomepageDuelResult(authToken, currentDuel.id, { result })
      dispatch(setCurrentDuel(duel.data))

      if (duel.data.status === 'finalizing') {
        setDuelResultMessage('Waiting for the other player to log their result.')
        setDuelResultMessageTone('accent')
        setIsDuelResultMessageSticky(false)
      }
    } catch (error: unknown) {
      // On conflict the backend resets validated flags and returns a result error.
      // Optimistically reset validation state so buttons unlock without waiting for the poll.
      if (currentDuel) {
        dispatch(setCurrentDuel({ ...currentDuel, challenger_validated: false, winner_validated: false }))
      }
      setDuelResultMessage(
        toReadableApiError(error, 'Unable to submit duel result right now.'),
      )
      setDuelResultMessageTone('warning')
      setIsDuelResultMessageSticky(true)
    } finally {
      setIsDuelResultSubmitLoading(false)
    }
  }

  async function handleReportFromResultModal() {
    if (!currentDuel || currentDuel.status !== 'finalizing' || isDuelResultReportLoading) {
      return
    }

    setIsDuelResultReportLoading(true)

    try {
      const duel = await reportHomepageDuelIncident(authToken, currentDuel.id, {
        message: 'Duel result disputed via report.',
        category: 'duel_dispute',
      })
      dispatch(setCurrentDuel(duel.data))
      setIsDuelResultModalOpen(false)
    } catch (error: unknown) {
      setDuelResultMessage(toReadableApiError(error, 'Unable to report duel right now.'))
      setDuelResultMessageTone('warning')
      setIsDuelResultMessageSticky(true)
    } finally {
      setIsDuelResultReportLoading(false)
    }
  }

  async function handleReportVoidedOpponent(reason: string) {
    if (
      !duelOutcomeBattleId ||
      duelOutcomeDisplay !== 'voided' ||
      !duelOutcomeCanReportOpponent ||
      isDuelOutcomeReportLoading
    ) {
      return
    }

    setIsDuelOutcomeReportLoading(true)

    try {
      const duel = await reportHomepageDuelIncident(authToken, duelOutcomeBattleId, {
        message: reason,
        category: 'duel_dispute',
      })

      dispatch(setCurrentDuel(duel.data))
      setDuelOutcomeCanReportOpponent(false)
      setDuelOutcomeReportMessage(`Report submitted for ${duelOutcomeOpponentName}.`)
      setDuelOutcomeReportMessageTone('accent')
    } catch (error: unknown) {
      setDuelOutcomeReportMessage(
        toReadableApiError(error, 'Unable to report opponent right now.'),
      )
      setDuelOutcomeReportMessageTone('warning')
    } finally {
      setIsDuelOutcomeReportLoading(false)
    }
  }

  function handleReportedBlockModalOpenChange(open: boolean) {
    setIsReportedBlockModalOpen(open)
    if (!open) {
      setReportedBlockMessage(null)
      setReportedBlockMessageTone('muted')
    }
  }

  async function handleAppealReport() {
    if (!reportedBlockReportId || isAppealLoading || isConcedeLoading) return

    setIsAppealLoading(true)
    setReportedBlockMessage(null)

    try {
      await appealIncidentReport(authToken, reportedBlockReportId, {
        message: 'I appeal this report.',
      })
      setReportedBlockMessage('Your appeal has been submitted. A moderator will review it.')
      setReportedBlockMessageTone('accent')
      setIsReportedBlockModalOpen(false)
      void refreshCurrentDuelSnapshot({ silent: true })
    } catch (error: unknown) {
      setReportedBlockMessage(toReadableApiError(error, 'Unable to submit appeal right now.'))
      setReportedBlockMessageTone('warning')
    } finally {
      setIsAppealLoading(false)
    }
  }

  async function handleConcedeReport() {
    if (!reportedBlockReportId || isAppealLoading || isConcedeLoading) return

    setIsConcedeLoading(true)
    setReportedBlockMessage(null)

    try {
      await concedeIncidentReport(authToken, reportedBlockReportId, {
        message: 'I concede and accept the report.',
      })
      setReportedBlockMessage('You have conceded. The report is now under moderator review.')
      setReportedBlockMessageTone('muted')
      setIsReportedBlockModalOpen(false)
      void refreshCurrentDuelSnapshot({ silent: true })
    } catch (error: unknown) {
      setReportedBlockMessage(toReadableApiError(error, 'Unable to concede right now.'))
      setReportedBlockMessageTone('warning')
    } finally {
      setIsConcedeLoading(false)
    }
  }

  async function handleMarkNotificationRead(id: string) {
    setNotificationsState((prev) => ({
      ...prev,
      data: prev.data.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    }))
    setNotificationUnreadCount((count) => Math.max(0, count - 1))
  }

  async function handleMarkAllNotificationsRead() {
    setNotificationsState((prev) => ({
      ...prev,
      data: prev.data.map((item) => ({ ...item, isRead: true })),
    }))
    setNotificationUnreadCount(0)
  }

  function loadNotifications(force = false) {
    void force
    setNotificationsState((prev) => ({
      ...prev,
      status: 'idle',
      errorMessage: undefined,
    }))
  }

  function handleNotificationsMenuOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return
    }

    loadNotifications()
  }

  function retryTournaments() {
    setTournamentState((prev) => ({ ...prev, status: 'loading', errorMessage: undefined }))
    const controller = new AbortController()
    void fetchHomepageTournaments(controller.signal)
      .then((result) => {
        setTournamentState({ status: 'success', data: result.data, source: result.source })
      })
      .catch((error: unknown) => {
        setTournamentState({
          status: 'error',
          data: [],
          source: 'api',
          errorMessage: error instanceof Error ? error.message : 'Unable to load tournaments.',
        })
      })
  }

  function retryTopBladers() {
    setTopBladersState((prev) => ({ ...prev, status: 'loading', errorMessage: undefined }))
    const controller = new AbortController()
    void fetchHomepageTopBladers(preferredRankingBoardId, controller.signal, {
      bypassCache: true,
    })
      .then((result) => {
        setTopBladersState({ status: 'success', data: result.data, source: result.source })
      })
      .catch((error: unknown) => {
        setTopBladersState({
          status: 'error',
          data: [],
          source: 'api',
          errorMessage: error instanceof Error ? error.message : 'Unable to load top bladers.',
        })
      })
  }

  return {
    viewer,
    tournamentState,
    topBladersState,
    notificationsState,
    notificationUnreadCount,
    isStartDuelLoading,
    isStartDuelModalOpen,
    inviteCode,
    inviteQrDataUrl,
    inviteErrorMessage,
    opponentInviteCode,
    isInviteSubmitLoading,
    inviteSubmitMessage,
    inviteSubmitMessageTone,
    currentDuel,
    currentDuelSeat,
    isIncomingDuelPopupOpen,
    isIncomingDuelAcceptLoading,
    isIncomingDuelDeclineLoading,
    isDuelProgressActionLoading,
    isDuelProgressExitLoading,
    isDuelResultModalOpen,
    isDuelResultSubmitLoading,
    isDuelResultExitLoading,
    duelResultMessage,
    duelResultMessageTone,
    isDuelResultActionDisabled,
    isDuelResultCloseConfirmationRequired,
    isDuelOutcomeModalOpen,
    duelOutcome,
    duelOutcomePointsDelta,
    duelOutcomeOpponentName,
    duelOutcomeVoidedMessageOverride,
    duelOutcomeCanReportOpponent,
    duelOutcomeReportMessage,
    duelOutcomeReportMessageTone,
    isDuelOutcomeReportLoading,
    isStartDuelProgressMode:
      currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing',
    duelProgressPrimaryLabel,
    isDuelProgressPrimaryDisabled,
    isDuelProgressCloseConfirmationRequired,
    duelProgressCloseWarningMessage,
    duelElapsedSeconds,
    duelFeedbackMessage,
    duelFeedbackTone,
    getStartDuelDisabledReason,
    handleStartDuel,
    handleStartDuelModalOpenChange,
    handleIncomingDuelPopupOpenChange,
    handleOpponentInviteCodeChange,
    handleSubmitOpponentInviteCode,
    handleAcceptIncomingDuel,
    handleDeclineIncomingDuel,
    handleDuelProgressPrimaryAction,
    handleConfirmDuelProgressClose,
    handleDuelResultModalOpenChange,
    handleConfirmDuelResultClose,
    handleDuelOutcomeModalOpenChange,
    handleSubmitDuelResult,
    handleReportFromResultModal,
    isDuelResultReportLoading,
    handleReportVoidedOpponent,
    isReportedBlockModalOpen,
    reportedBlockReportId,
    isAppealLoading,
    isConcedeLoading,
    reportedBlockMessage,
    reportedBlockMessageTone,
    handleReportedBlockModalOpenChange,
    handleAppealReport,
    handleConcedeReport,
    refreshCurrentDuelSnapshot,
    handleNotificationsMenuOpenChange,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    retryTournaments,
    retryTopBladers,
  }
}
