import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  canAccessAdminPanel,
  canAccessMemberSurface,
  canAccessDuelHistory,
  canAccessParentDashboard,
} from '../../features/auth/policies/authPolicy'
import { useActiveProfileSwitcher } from '../../features/auth/hooks/useActiveProfileSwitcher'
import { logoutUser } from '../../features/auth/services/authService'
import { HomeHeader } from '../../features/home/components/HomeHeader'
import type { HomeRole } from '../../features/home/types/homepage'
import { useWalletBalance } from '../../features/wallet/hooks/useWalletBalance'
import { routePaths } from '../../routes/route-paths'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { signOut, type AuthState } from '../../store/slices/authSlice'
import { cn } from '../../utils/cn'

type SiteNavbarProps = {
  sticky?: boolean
  authSessionOverride?: AuthState | null
  allowProfileSwitching?: boolean
}

export function SiteNavbar({
  sticky = false,
  authSessionOverride = null,
  allowProfileSwitching = true,
}: SiteNavbarProps) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const storedAuthSession = useAppSelector((state) => state.auth)
  const authSession = authSessionOverride ?? storedAuthSession
  const [isLogoutLoading, setIsLogoutLoading] = useState(false)
  const walletBalanceBz = useWalletBalance(authSession)
  const {
    isProfileSwitching,
    profileSwitchFeedback,
    clearProfileSwitchFeedback,
    handleSelectProfile,
  } = useActiveProfileSwitcher(authSession)

  const role: HomeRole = authSession.isAuthenticated ? authSession.role : 'guest'

  async function handleLogout() {
    if (!authSession.isAuthenticated || isLogoutLoading) {
      return
    }

    setIsLogoutLoading(true)

    try {
      await logoutUser()
    } catch {
      // Force local sign out even when API revoke fails.
    }

    dispatch(signOut())
    navigate(routePaths.login, { replace: true })
    setIsLogoutLoading(false)
  }

  function handleStartDuel() {
    if (!authSession.isAuthenticated) {
      navigate(routePaths.login)
      return
    }

    navigate(routePaths.dashboard)
  }

  return (
    <div className={cn(sticky && 'sticky top-2 z-50 sm:top-3')}>
      <HomeHeader
        role={role}
        displayName={authSession.displayName ?? undefined}
        points={authSession.points ?? undefined}
        walletBalanceBz={walletBalanceBz ?? undefined}
        activeProfileId={authSession.userId}
        activeProfileKind={authSession.activeProfileKind}
        profiles={authSession.profiles}
        isProfileSwitching={isProfileSwitching}
        showAdminDashboardLink={canAccessAdminPanel(authSession)}
        showDuelHistoryLink={canAccessDuelHistory(authSession)}
        showParentDashboardLink={canAccessParentDashboard(authSession)}
        showParentRequestReviewLink={false}
        notifications={[]}
        notificationsLoading={false}
        notificationsErrorMessage={undefined}
        isStartDuelLoading={false}
        startDuelDisabledReason={undefined}
        duelFeedbackMessage={null}
        duelFeedbackTone="muted"
        showStartDuel={canAccessMemberSurface(authSession)}
        onStartDuel={handleStartDuel}
        onSelectProfile={
          authSession.isAuthenticated && allowProfileSwitching
            ? handleSelectProfile
            : undefined
        }
        onLogout={authSession.isAuthenticated ? handleLogout : undefined}
        isLogoutLoading={isLogoutLoading}
        onNotificationsOpenChange={() => {}}
        onMarkNotificationRead={() => {}}
        onMarkAllNotificationsRead={() => {}}
      />
      {profileSwitchFeedback ? (
        <div className="mt-2 rounded-md border border-amber-400/25 bg-amber-300/8 px-3 py-2 text-xs text-amber-100">
          <div className="flex items-start justify-between gap-2">
            <p aria-live="polite">{profileSwitchFeedback.message}</p>
            <button
              type="button"
              onClick={clearProfileSwitchFeedback}
              className="shrink-0 text-white/55 transition hover:text-white/85"
              aria-label="Dismiss profile switch message"
            >
              ×
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
