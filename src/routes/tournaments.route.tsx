import { EventsPage } from '../pages/EventsPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function TournamentsRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = authSession.isAuthenticated && authSession.role !== 'admin'
  const redirectTo = authSession.role === 'admin' ? routePaths.admin : routePaths.login

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <EventsPage />
    </ProtectedRoute>
  )
}
