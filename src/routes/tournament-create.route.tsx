import {
  canAccessAdminPanel,
  canAccessMemberSurface,
} from '../features/auth/policies/authPolicy'
import { CreateTournamentPage } from '../pages/CreateTournamentPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function TournamentCreateRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isOrganizer = authSession.role === 'organizer' || authSession.capabilities.can_create_tournament
  const isAllowed = canAccessMemberSurface(authSession) && isOrganizer
  const redirectTo = authSession.isAuthenticated
    ? (canAccessAdminPanel(authSession) ? routePaths.admin : routePaths.tournaments)
    : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <CreateTournamentPage />
    </ProtectedRoute>
  )
}
