import { startTransition, useEffect, useRef, useState } from 'react'

import {
  fetchHomepageNotificationUnreadCount,
  fetchHomepageNotifications,
  fetchHomepageTopBladers,
  fetchHomepageTournaments,
  markHomepageNotificationRead,
  markHomepageNotificationsReadAll,
  requestHomepageDuelInvite,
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
  | { kind: 'guest_redirect'; message: string }
  | { kind: 'restricted'; message: string }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string }

type HomepageModulesOptions = {
  role: HomeRole
  authToken: string | null
  preferredRankingBoardId?: string
  shouldLoadTopBladers?: boolean
}

function createModuleState<T>(data: T): ModuleState<T> {
  return { status: 'idle', data, source: 'api' }
}

export function useHomepageModules({
  role,
  authToken,
  preferredRankingBoardId,
  shouldLoadTopBladers = true,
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
  const [duelFeedbackMessage, setDuelFeedbackMessage] = useState<string | null>(null)
  const [duelFeedbackTone, setDuelFeedbackTone] = useState<'accent' | 'warning' | 'muted'>(
    'muted',
  )
  const duelMessageTimeoutRef = useRef<number | null>(null)

  const viewer: HomeViewer =
    role === 'guest'
      ? { role }
      : {
          role,
          displayName: undefined,
          points: undefined,
        }

  useEffect(() => {
    const controller = new AbortController()

    startTransition(() => {
      setTournamentState((prev) => ({ ...prev, status: 'loading', errorMessage: undefined }))
    })

    void fetchHomepageTournaments(controller.signal)
      .then((result) => {
        startTransition(() => {
          setTournamentState({
            status: 'success',
            data: result.data,
            source: result.source,
          })
        })
      })
      .catch((error: unknown) => {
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

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!shouldLoadTopBladers) {
      return
    }

    const controller = new AbortController()

    startTransition(() => {
      setTopBladersState((prev) => ({
        ...prev,
        status: 'loading',
        errorMessage: undefined,
      }))
    })

    void fetchHomepageTopBladers(preferredRankingBoardId, controller.signal)
      .then((result) => {
        startTransition(() => {
          setTopBladersState({
            status: 'success',
            data: result.data,
            source: result.source,
          })
        })
      })
      .catch((error: unknown) => {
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

    return () => controller.abort()
  }, [preferredRankingBoardId, shouldLoadTopBladers])

  useEffect(() => {
    const controller = new AbortController()

    if (role === 'guest') {
      setNotificationsState({
        status: 'idle',
        data: [],
        source: 'api',
      })
      setNotificationUnreadCount(0)
      return () => controller.abort()
    }

    // Keep homepage cheap: fetch only unread count on load.
    setNotificationsState((prev) => ({
      ...prev,
      status: prev.data.length ? prev.status : 'idle',
      errorMessage: undefined,
    }))

    void fetchHomepageNotificationUnreadCount(authToken, controller.signal)
      .then((countResult) => {
        startTransition(() => {
          setNotificationUnreadCount(countResult.data)
        })
      })
      .catch((error: unknown) => {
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

    return () => controller.abort()
  }, [authToken, role])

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

  async function handleStartDuel(): Promise<StartDuelResult> {
    if (role === 'guest') {
      const result: StartDuelResult = {
        kind: 'guest_redirect',
        message: 'Log in to start a Duel.',
      }
      pushDuelFeedback(result, 'warning')
      return result
    }

    if (role === 'admin' || role === 'moderator') {
      const result: StartDuelResult = {
        kind: 'restricted',
        message: 'This role is restricted from Duel actions.',
      }
      pushDuelFeedback(result, 'warning')
      return result
    }

    setIsStartDuelLoading(true)

    try {
      const invite = await requestHomepageDuelInvite(authToken)
      const result: StartDuelResult = {
        kind: 'success',
        message:
          invite.data.invite_url
            ? `Duel invite ready: ${invite.data.invite_url}`
            : 'Duel quick-start is ready.',
      }
      pushDuelFeedback(result, 'accent')
      return result
    } catch (error: unknown) {
      const result: StartDuelResult = {
        kind: 'error',
        message: error instanceof Error ? error.message : 'Unable to start Duel.',
      }
      pushDuelFeedback(result, 'warning')
      return result
    } finally {
      setIsStartDuelLoading(false)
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
    duelFeedbackMessage,
    duelFeedbackTone,
    getStartDuelDisabledReason,
    handleStartDuel,
    handleNotificationsMenuOpenChange,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    retryTournaments,
    retryTopBladers,
  }
}
