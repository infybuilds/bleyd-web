import { canAccessMemberSurface } from '../features/auth/policies/authPolicy'
import { WalletPage } from '../pages/WalletPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function WalletRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessMemberSurface(authSession)

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={authSession.isAuthenticated ? routePaths.dashboard : routePaths.login}>
      <WalletPage />
    </ProtectedRoute>
  )
}
