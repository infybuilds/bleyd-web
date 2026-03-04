import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { logoutUser } from '../../features/auth/services/authService'
import { HomeHeader } from '../../features/home/components/HomeHeader'
import type { HomeRole } from '../../features/home/types/homepage'
import { routePaths } from '../../routes/route-paths'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { signOut } from '../../store/slices/authSlice'
import { cn } from '../../utils/cn'

type SiteNavbarProps = {
  sticky?: boolean
}

export function SiteNavbar({ sticky = false }: SiteNavbarProps) {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const authSession = useAppSelector((state) => state.auth)
  const [isLogoutLoading, setIsLogoutLoading] = useState(false)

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
    <div className={cn(sticky && 'sticky top-2 z-50')}>
      <HomeHeader
        role={role}
        displayName={authSession.displayName ?? undefined}
        points={authSession.points ?? undefined}
        notifications={[]}
        notificationsLoading={false}
        notificationsErrorMessage={undefined}
        isStartDuelLoading={false}
        startDuelDisabledReason={undefined}
        duelFeedbackMessage={null}
        duelFeedbackTone="muted"
        showStartDuel={false}
        onStartDuel={handleStartDuel}
        onLogout={authSession.isAuthenticated ? handleLogout : undefined}
        isLogoutLoading={isLogoutLoading}
        onNotificationsOpenChange={() => {}}
        onMarkNotificationRead={() => {}}
        onMarkAllNotificationsRead={() => {}}
      />
    </div>
  )
}
