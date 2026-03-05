import { Navigate } from 'react-router'

import { canAccessAdminPanel, canAccessMemberSurface } from '../features/auth/policies/authPolicy'
import { TournamentDetailPage } from '../pages/TournamentDetailPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function TournamentDetailRoute() {
  const authSession = useAppSelector((state) => state.auth)

  if (canAccessAdminPanel(authSession)) {
    return <Navigate to={routePaths.admin} replace />
  }

  return (
    <ProtectedRoute
      isAllowed={canAccessMemberSurface(authSession)}
      redirectTo={routePaths.login}
    >
      <TournamentDetailPage />
    </ProtectedRoute>
  )
}
