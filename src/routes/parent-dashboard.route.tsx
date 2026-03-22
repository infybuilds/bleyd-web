import { canAccessParentDashboard } from '../features/auth/policies/authPolicy'
import { ParentDashboardPage } from '../pages/ParentDashboardPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function ParentDashboardRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessParentDashboard(authSession)
  const redirectTo = authSession.isAuthenticated ? routePaths.dashboard : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <ParentDashboardPage />
    </ProtectedRoute>
  )
}
