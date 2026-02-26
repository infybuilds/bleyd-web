import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { AnnouncementsSection } from './AnnouncementsSection'
import { HomeFooter } from './HomeFooter'
import { HomeHeader } from './HomeHeader'
import { NewsSection } from './NewsSection'
import { TopBladersSection } from './TopBladersSection'
import { TournamentSection } from './TournamentSection'
import { newsItems } from '../data/mockHomepageData'
import { useHomepageModules } from '../hooks/useHomepageModules'
import { fetchAuthProfile, logoutUser } from '../../auth/services/authService'
import { routePaths } from '../../../routes/route-paths'
import { useAppDispatch, useAppSelector } from '../../../store/hooks'
import { signOut, syncProfileSuccess } from '../../../store/slices/authSlice'

export function HomepageShell() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const authSession = useAppSelector((state) => state.auth)
  const topBladersSectionRef = useRef<HTMLDivElement | null>(null)
  const [isLogoutLoading, setIsLogoutLoading] = useState(false)
  const [shouldLoadTopBladers, setShouldLoadTopBladers] = useState(() => {
    if (typeof window === 'undefined') {
      return true
    }

    return typeof window.IntersectionObserver === 'undefined'
  })
  const envRole = (import.meta.env.VITE_DEMO_ROLE as
    | 'guest'
    | 'player'
    | 'organizer'
    | 'admin'
    | 'moderator'
    | undefined) ?? 'guest'
  const envAuthToken = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? null

  const role = authSession.isAuthenticated ? authSession.role : envRole
  const authToken = authSession.isAuthenticated ? authSession.token : envAuthToken

  const {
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
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    handleNotificationsMenuOpenChange,
    retryTournaments,
    retryTopBladers,
  } = useHomepageModules({
    role,
    authToken: role === 'guest' ? null : authToken,
    preferredRankingBoardId: import.meta.env.VITE_HOMEPAGE_RANKING_BOARD_ID,
    shouldLoadTopBladers,
  })

  useEffect(() => {
    if (shouldLoadTopBladers) {
      return
    }

    const node = topBladersSectionRef.current
    if (!node) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadTopBladers(true)
          observer.disconnect()
        }
      },
      { rootMargin: '220px 0px' },
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [shouldLoadTopBladers])

  useEffect(() => {
    if (!authSession.isAuthenticated || !authSession.token) {
      return
    }

    let ignore = false

    void fetchAuthProfile()
      .then((result) => {
        if (ignore) {
          return
        }

        dispatch(syncProfileSuccess({ user: result.user }))
      })
      .catch(() => {
        // 401 is handled centrally by axios interceptors; non-401 failures should not block dashboard render.
      })

    return () => {
      ignore = true
    }
  }, [authSession.isAuthenticated, authSession.token, dispatch])

  async function onStartDuel() {
    const result = await handleStartDuel()

    if (result.kind === 'guest_redirect') {
      navigate(routePaths.login)
    }
  }

  async function onLogout() {
    if (isLogoutLoading) {
      return
    }

    setIsLogoutLoading(true)

    try {
      await logoutUser()
    } catch {
      // Clear local session even when the revoke request fails to avoid leaving a stale client auth state.
    }

    dispatch(signOut())
    navigate(routePaths.login, { replace: true })
  }

  return (
    <main className="flex min-h-screen flex-col">
      <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
        <HomeHeader
          role={viewer.role}
          displayName={
            authSession.isAuthenticated ? (authSession.displayName ?? viewer.displayName) : viewer.displayName
          }
          points={authSession.isAuthenticated ? (authSession.points ?? viewer.points) : viewer.points}
          unreadCount={notificationUnreadCount}
          notifications={notificationsState.data}
          notificationsLoading={notificationsState.status === 'loading'}
          notificationsErrorMessage={notificationsState.errorMessage}
          isStartDuelLoading={isStartDuelLoading}
          startDuelDisabledReason={getStartDuelDisabledReason()}
          duelFeedbackMessage={duelFeedbackMessage}
          duelFeedbackTone={duelFeedbackTone}
          onStartDuel={onStartDuel}
          onLogout={onLogout}
          isLogoutLoading={isLogoutLoading}
          onNotificationsOpenChange={handleNotificationsMenuOpenChange}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        />

        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
          <div className="grid gap-3 xl:grid-cols-[22rem_minmax(0,1fr)_23rem]">
            <div className="space-y-3">
              <NewsSection items={newsItems} />
              <AnnouncementsSection />
            </div>

            <TournamentSection
              items={tournamentState.data}
              status={tournamentState.status}
              source={tournamentState.source}
              errorMessage={tournamentState.errorMessage}
              onRetry={retryTournaments}
            />

            <div ref={topBladersSectionRef} className="space-y-3">
              <TopBladersSection
                items={topBladersState.data}
                status={topBladersState.status}
                source={topBladersState.source}
                errorMessage={topBladersState.errorMessage}
                onRetry={retryTopBladers}
              />
            </div>
          </div>
        </section>
      </div>

      <HomeFooter />
    </main>
  )
}
