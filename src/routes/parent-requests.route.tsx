import { canReviewParentRequests } from '../features/auth/policies/authPolicy'
import { ParentRequestsPage } from '../pages/ParentRequestsPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function ParentRequestsRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canReviewParentRequests(authSession)
  const redirectTo = authSession.isAuthenticated ? routePaths.dashboard : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <ParentRequestsPage />
    </ProtectedRoute>
  )
}
