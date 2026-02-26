import { Navigate } from 'react-router'

import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function AppRoute() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated)

  return (
    <ProtectedRoute isAllowed={isAuthenticated} redirectTo={routePaths.login}>
      <Navigate to={routePaths.dashboard} replace />
    </ProtectedRoute>
  )
}
