import { DashboardPage } from '../pages/DashboardPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function DashboardRoute() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated)

  return (
    <ProtectedRoute isAllowed={isAuthenticated} redirectTo={routePaths.login}>
      <DashboardPage />
    </ProtectedRoute>
  )
}
