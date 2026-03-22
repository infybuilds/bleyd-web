import { DashboardPage } from '../pages/DashboardPage'
import {
  canAccessAdminPanel,
  canAccessMemberSurface,
} from '../features/auth/policies/authPolicy'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function DashboardRoute() {
  const authSession = useAppSelector((state) => state.auth)

  const isAllowed = canAccessMemberSurface(authSession)
  const redirectTo = canAccessAdminPanel(authSession) ? routePaths.admin : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <DashboardPage />
    </ProtectedRoute>
  )
}
