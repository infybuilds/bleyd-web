import { Navigate } from 'react-router'

import { TournamentDetailPage } from '../pages/TournamentDetailPage'
import { useAppSelector } from '../store/hooks'
import { routePaths } from './route-paths'

export default function TournamentDetailRoute() {
  const authSession = useAppSelector((state) => state.auth)

  if (authSession.isAuthenticated && authSession.role === 'admin') {
    return <Navigate to={routePaths.admin} replace />
  }

  return <TournamentDetailPage />
}
