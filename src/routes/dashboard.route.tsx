import { DashboardPage } from '../pages/DashboardPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function DashboardRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = authSession.isAuthenticated && authSession.role !== 'admin'
  const redirectTo = authSession.role === 'admin' ? routePaths.admin : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <DashboardPage />
    </ProtectedRoute>
  )
}
