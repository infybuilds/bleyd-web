import {
  canAccessAdminPanel,
  canCreateTournament,
  canAccessMemberSurface,
  canSuperviseTournaments,
} from '../features/auth/policies/authPolicy'
import { EditTournamentPage } from '../pages/EditTournamentPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function TournamentEditRoute() {
  const authSession = useAppSelector((state) => state.auth)
  // PRD-36: organizers reach edit via can-create; supervisors (admins/moderators) reach it via
  // the supervise capability. Owner-vs-supervisor ownership is enforced inside EditTournamentPage.
  const isAllowed =
    (canAccessMemberSurface(authSession) && canCreateTournament(authSession)) ||
    canSuperviseTournaments(authSession)
  const redirectTo = authSession.isAuthenticated
    ? (canAccessAdminPanel(authSession) ? routePaths.admin : routePaths.tournaments)
    : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <EditTournamentPage />
    </ProtectedRoute>
  )
}
