import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import * as QRCode from 'qrcode'

import {
  acceptHomepageDuel,
  cancelHomepageDuel,
  createHomepageDuelChallenge,
  declineHomepageDuel,
  endHomepageDuel,
  fetchHomepageCurrentDuel,
  fetchHomepageNotificationUnreadCount,
  fetchHomepageNotifications,
  fetchHomepageTopBladers,
  fetchHomepageTournaments,
  markHomepageNotificationRead,
  markHomepageNotificationsReadAll,
  reportHomepageDuelIncident,
  requestHomepageDuelInvite,
  startHomepageDuel,
  submitHomepageDuelResult,
  type DuelResource,
} from '../services/homepageService'
import type {
  HomeNotificationItem,
  HomeRole,
  HomeViewer,
  ModuleState,
  TopBlader,
  TournamentListItem,
} from '../types/homepage'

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
const DUEL_RESULT_CONFLICT_MAX_ATTEMPTS = 3
const DUEL_POLL_INTERVAL_MS = 5000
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

function getRemainingDuelCountdownSeconds(duel: DuelResource | null, nowMs: number) {
  if (!duel || duel.status !== 'ongoing') {
    return 0
  }

  const startedMs = parseDateMs(duel.started_at)
  if (startedMs === null) {
    return 0
  }

  const elapsedSeconds = Math.max(0, Math.floor((nowMs - startedMs) / 1000))
  return Math.max(0, DUEL_CANCEL_GRACE_SECONDS - elapsedSeconds)
}

function formatCountdown(seconds: number) {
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

  if (duel.status === 'ready' && seat === 'challenged') {
    return 'Waiting for the host to start the battle.'
  }

  if (duel.status === 'ready' && seat === 'challenger') {
    return 'Your duel is ready. Press Start Duel to begin.'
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

  const [currentDuel, setCurrentDuel] = useState<DuelResource | null>(null)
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
  const [isDuelSnapshotLoading, setIsDuelSnapshotLoading] = useState(false)
  const [duelNowMs, setDuelNowMs] = useState(() => Date.now())

  const [duelFeedbackMessage, setDuelFeedbackMessage] = useState<string | null>(null)
  const [duelFeedbackTone, setDuelFeedbackTone] = useState<'accent' | 'warning' | 'muted'>(
    'muted',
  )

  const duelMessageTimeoutRef = useRef<number | null>(null)
  const duelProgressAutoOpenKeyRef = useRef<string | null>(null)
  const duelResultAutoOpenKeyRef = useRef<string | null>(null)
  const duelOutcomeAutoOpenKeyRef = useRef<string | null>(null)
  const duelOutcomeDismissedKeyRef = useRef<string | null>(null)
  const duelCompletedBattleIdRef = useRef<number | null>(null)
  const duelExitInitiatorBattleIdRef = useRef<number | null>(null)
  const duelInviteRequestSeqRef = useRef(0)
  const pendingDuelDismissInFlightRef = useRef(false)
  const startDuelActionInFlightRef = useRef(false)

  const isDuelRoleEligible = role === 'player' || role === 'organizer'
  const currentDuelSeat = currentDuel
    ? resolveDuelSeat(currentDuel, actorDisplayName, actorUserId)
    : 'unknown'
  const duelSecondsRemaining = getRemainingDuelCountdownSeconds(currentDuel, duelNowMs)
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

  function persistDismissedDuelOutcomeKey(dismissedKey: string) {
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
  }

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
  }) => {
    if (!isDuelRoleEligible || !authToken) {
      setCurrentDuel(null)
      return
    }

    if (!options?.silent) {
      setIsDuelSnapshotLoading(true)
    }

    try {
      const duel = await fetchHomepageCurrentDuel(authToken, options?.signal)
      const nextDuel = duel.data
      if (nextDuel && (nextDuel.status === 'game_over' || nextDuel.status === 'invalid')) {
        const terminalKey = `${nextDuel.id}:${nextDuel.status}`
        if (duelOutcomeDismissedKeyRef.current === terminalKey) {
          setCurrentDuel(null)
          return
        }
      }

      setCurrentDuel(nextDuel)
      if (!options?.silent) {
        setInviteSubmitMessage(nextDuel ? 'Duel status synced.' : 'No active duel found.')
        setInviteSubmitMessageTone('muted')
      }
    } catch (error: unknown) {
      if (!options?.silent) {
        setInviteSubmitMessage(toReadableApiError(error, 'Unable to check duel status.'))
        setInviteSubmitMessageTone('warning')
      }
    } finally {
      if (!options?.silent) {
        setIsDuelSnapshotLoading(false)
      }
    }
  }, [authToken, isDuelRoleEligible])

  const viewer: HomeViewer =
    role === 'guest'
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
    let cancelled = false

    if (role === 'guest') {
      setNotificationsState({
        status: 'idle',
        data: [],
        source: 'api',
      })
      setNotificationUnreadCount(0)
      return () => {
        cancelled = true
      }
    }

    // Keep homepage cheap: fetch only unread count on load.
    setNotificationsState((prev) => ({
      ...prev,
      status: prev.data.length ? prev.status : 'idle',
      errorMessage: undefined,
    }))

    void fetchHomepageNotificationUnreadCount(authToken)
      .then((countResult) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setNotificationUnreadCount(countResult.data)
        })
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return
        }
        startTransition(() => {
          setNotificationsState((prev) => ({
            ...prev,
            errorMessage:
              error instanceof Error
                ? error.message
                : 'Unable to load notification count.',
          }))
          setNotificationUnreadCount(0)
        })
      })

    return () => {
      cancelled = true
    }
  }, [authToken, role])

  useEffect(() => {
    if (!isDuelRoleEligible || !authToken) {
      setCurrentDuel(null)
      setIsIncomingDuelPopupOpen(false)
      duelProgressAutoOpenKeyRef.current = null
    }
  }, [authToken, isDuelRoleEligible, refreshCurrentDuelSnapshot])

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
  }, [currentDuel?.id, currentDuel?.status, actorDisplayName, actorUserId])

  useEffect(() => {
    if (
      currentDuel &&
      (currentDuel.status === 'ready' || currentDuel.status === 'ongoing')
    ) {
      const autoOpenKey = `${currentDuel.id}:${currentDuel.status}`
      if (duelProgressAutoOpenKeyRef.current !== autoOpenKey) {
        duelProgressAutoOpenKeyRef.current = autoOpenKey
        setIsStartDuelModalOpen(true)
      }

      return
    }

    duelProgressAutoOpenKeyRef.current = null
  }, [currentDuel?.id, currentDuel?.status])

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
        setCurrentDuel(null)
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
        setCurrentDuel(null)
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
          setDuelOutcomeVoidedMessageOverride(
            `${resolveOpponentDisplayName(currentDuel, currentDuelSeat)} left the battle and the battle has now been voided.`,
          )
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
  }, [currentDuel, currentDuelSeat, actorUserId])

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

    const conflictCount = Number(currentDuel.result_conflict_count ?? 0)
    if (
      conflictCount > 0 &&
      !hasCurrentActorSubmittedResult &&
      !hasOpponentSubmittedResult
    ) {
      const attemptsLeft = Math.max(0, DUEL_RESULT_CONFLICT_MAX_ATTEMPTS - conflictCount)
      setDuelResultMessage(`You both chose the same option. Attempts left: ${attemptsLeft}.`)
      setDuelResultMessageTone('warning')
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
    if (!isDuelRoleEligible || !authToken) {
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
    const intervalId = window.setInterval(syncCurrentDuel, DUEL_POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [authToken, isDuelRoleEligible, refreshCurrentDuelSnapshot])

  useEffect(() => {
    if (!currentDuel || INACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      setOpponentInviteCode('')
      clearDuelInviteSubmitState()
    }
  }, [currentDuel?.id, currentDuel?.status])

  useEffect(() => {
    if (!currentDuel || currentDuel.status !== 'ongoing') {
      return
    }

    setDuelNowMs(Date.now())

    const intervalId = window.setInterval(() => {
      setDuelNowMs(Date.now())
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [currentDuel?.id, currentDuel?.status, currentDuel?.started_at])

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
    if (role === 'admin' || role === 'moderator') {
      return 'This role cannot start Duel actions.'
    }

    return undefined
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
        setCurrentDuel(duel.data)
        pushDuelFeedback(
          { kind: 'opened', message: 'Duel invite cancelled.' },
          'muted',
        )
        return
      }

      const duel = await declineHomepageDuel(authToken, currentDuel.id)
      setCurrentDuel(duel.data)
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

    if (open && !currentDuel) {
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

    if (role === 'admin' || role === 'moderator') {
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

  useEffect(() => {
    const isProgressMode = currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing'
    if (
      !isStartDuelModalOpen ||
      isProgressMode ||
      isStartDuelLoading ||
      startDuelActionInFlightRef.current ||
      role === 'admin' ||
      role === 'moderator' ||
      !authToken ||
      inviteCode ||
      inviteErrorMessage
    ) {
      return
    }

    if (currentDuel && ACTIVE_DUEL_STATUSES.has(currentDuel.status)) {
      return
    }

    void handleStartDuel()
  }, [
    isStartDuelModalOpen,
    isStartDuelLoading,
    inviteCode,
    inviteErrorMessage,
    currentDuel?.id,
    currentDuel?.status,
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
      setCurrentDuel(duel.data)
      setInviteSubmitMessage('Duel challenge sent. Waiting for opponent response.')
      setInviteSubmitMessageTone('accent')
    } catch (error: unknown) {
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
      setCurrentDuel(duel.data)
      setIsIncomingDuelPopupOpen(false)
      pushDuelFeedback(
        { kind: 'opened', message: 'Duel accepted. Waiting for the host to start the battle.' },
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
      setCurrentDuel(duel.data)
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

  const isCurrentDuelHost = currentDuelSeat === 'challenger'
  const isReadyWaitingForHost =
    currentDuel?.status === 'ready' &&
    currentDuelSeat === 'challenged'
  const isOngoingWaitingForHost =
    currentDuel?.status === 'ongoing' &&
    currentDuelSeat === 'challenged' &&
    duelSecondsRemaining <= 0

  const duelProgressPrimaryLabel =
    isReadyWaitingForHost
      ? 'Waiting for the host to start the battle'
      : isOngoingWaitingForHost
      ? 'Waiting for the host to end the battle'
      : currentDuel?.status === 'ready'
      ? (isDuelProgressActionLoading ? 'Starting...' : 'Start Duel')
      : currentDuel?.status === 'ongoing'
        ? (duelSecondsRemaining > 0
            ? formatCountdown(duelSecondsRemaining)
            : (isDuelProgressActionLoading ? 'Ending...' : 'End Battle'))
        : 'Duel'

  const isDuelProgressPrimaryDisabled =
    !currentDuel ||
    isDuelProgressActionLoading ||
    isReadyWaitingForHost ||
    isOngoingWaitingForHost ||
    (currentDuel.status === 'ongoing' && duelSecondsRemaining > 0) ||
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
    if (!currentDuel) {
      return
    }

    if (
      currentDuel.status === 'ongoing' &&
      duelSecondsRemaining > 0
    ) {
      return
    }

    setIsDuelProgressActionLoading(true)

    try {
      if (currentDuel.status === 'ready') {
        if (!isCurrentDuelHost) {
          return
        }

        const duel = await startHomepageDuel(authToken, currentDuel.id)
        setCurrentDuel(duel.data)
        return
      }

      if (currentDuel.status === 'ongoing') {
        if (!isCurrentDuelHost) {
          return
        }

        const duel = await endHomepageDuel(authToken, currentDuel.id)
        setCurrentDuel(duel.data)
        pushDuelFeedback(
          { kind: 'opened', message: 'Duel ended. Log your result.' },
          'accent',
        )
      }
    } catch (error: unknown) {
      pushDuelFeedback(
        {
          kind: 'error',
          message: toReadableApiError(error, 'Unable to update duel state.'),
        },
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
      setCurrentDuel(duel.data)

      if (currentDuel.status === 'ready') {
        setIsStartDuelModalOpen(false)
        setCurrentDuel(null)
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
      setCurrentDuel(duel.data)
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
        setCurrentDuel(null)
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
      setCurrentDuel(duel.data)

      if (duel.data.status === 'finalizing') {
        setDuelResultMessage('Waiting for the other player to log their result.')
        setDuelResultMessageTone('accent')
        setIsDuelResultMessageSticky(false)
      }
    } catch (error: unknown) {
      setDuelResultMessage(
        toReadableApiError(error, 'Unable to submit duel result right now.'),
      )
      setDuelResultMessageTone('warning')
      setIsDuelResultMessageSticky(true)
    } finally {
      setIsDuelResultSubmitLoading(false)
    }
  }

  async function handleReportVoidedOpponent() {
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
        message: 'We kept choosing the same duel result three times.',
        category: 'duel_dispute',
      })

      setCurrentDuel(duel.data)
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

  async function handleMarkNotificationRead(id: string) {
    setNotificationsState((prev) => ({
      ...prev,
      data: prev.data.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    }))
    setNotificationUnreadCount((count) => Math.max(0, count - 1))

    try {
      await markHomepageNotificationRead(id, authToken)
    } catch {
      // Keep optimistic update to avoid UI flicker if the request fails.
    }
  }

  async function handleMarkAllNotificationsRead() {
    const unreadBefore = notificationsState.data.filter((item) => !item.isRead).length
    setNotificationsState((prev) => ({
      ...prev,
      data: prev.data.map((item) => ({ ...item, isRead: true })),
    }))
    setNotificationUnreadCount(0)

    try {
      await markHomepageNotificationsReadAll(authToken)
    } catch {
      setNotificationUnreadCount((count) => Math.max(count, unreadBefore))
    }
  }

  function loadNotifications(force = false) {
    if (role === 'guest') {
      return
    }

    if (
      !force &&
      (notificationsState.status === 'loading' ||
        notificationsState.status === 'success')
    ) {
      return
    }

    const controller = new AbortController()
    setNotificationsState((prev) => ({
      ...prev,
      status: 'loading',
      errorMessage: undefined,
    }))

    void fetchHomepageNotifications(authToken, controller.signal)
      .then((notificationsResult) => {
        startTransition(() => {
          setNotificationsState({
            status: 'success',
            data: notificationsResult.data,
            source: notificationsResult.source,
          })
        })
      })
      .catch((error: unknown) => {
        startTransition(() => {
          setNotificationsState({
            status: 'error',
            data: [],
            source: 'api',
            errorMessage:
              error instanceof Error ? error.message : 'Unable to load notifications.',
          })
        })
      })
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
    isDuelSnapshotLoading,
    isStartDuelProgressMode:
      currentDuel?.status === 'ready' || currentDuel?.status === 'ongoing',
    duelProgressPrimaryLabel,
    isDuelProgressPrimaryDisabled,
    isDuelProgressCloseConfirmationRequired,
    duelProgressCloseWarningMessage,
    duelSecondsRemaining,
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
    handleReportVoidedOpponent,
    refreshCurrentDuelSnapshot,
    handleNotificationsMenuOpenChange,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    retryTournaments,
    retryTopBladers,
  }
}
