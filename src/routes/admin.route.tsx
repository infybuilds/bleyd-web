import { AdminPage } from '../pages/AdminPage'
import { canAccessAdminPanel } from '../features/auth/policies/authPolicy'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function AdminRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessAdminPanel(authSession)
  const redirectTo = authSession.isAuthenticated ? routePaths.dashboard : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <AdminPage />
    </ProtectedRoute>
  )
}
