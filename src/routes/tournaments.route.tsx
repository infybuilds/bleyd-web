import { EventsPage } from '../pages/EventsPage'
import {
  canAccessAdminPanel,
  canAccessMemberSurface,
} from '../features/auth/policies/authPolicy'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function TournamentsRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessMemberSurface(authSession)
  const redirectTo = canAccessAdminPanel(authSession) ? routePaths.admin : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <EventsPage />
    </ProtectedRoute>
  )
}
