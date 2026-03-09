import { canAccessMemberSurface } from '../features/auth/policies/authPolicy'
import { MyReportsPage } from '../pages/MyReportsPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function MyReportsRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessMemberSurface(authSession)

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={routePaths.login}>
      <MyReportsPage />
    </ProtectedRoute>
  )
}
