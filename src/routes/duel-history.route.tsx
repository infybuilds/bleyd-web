import { canAccessDuelHistory } from '../features/auth/policies/authPolicy'
import { DuelHistoryPage } from '../pages/DuelHistoryPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function DuelHistoryRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessDuelHistory(authSession)
  const redirectTo = authSession.isAuthenticated ? routePaths.dashboard : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <DuelHistoryPage />
    </ProtectedRoute>
  )
}
