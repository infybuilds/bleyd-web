import { Navigate } from 'react-router'

import { LoginPage } from '../pages/LoginPage'
import { useAppSelector } from '../store/hooks'
import { routePaths } from './route-paths'

export default function LoginRoute() {
  const authSession = useAppSelector((state) => state.auth)

  if (authSession.isAuthenticated) {
    if (authSession.role === 'admin') {
      return <Navigate to={routePaths.admin} replace />
    }

    return <Navigate to={routePaths.dashboard} replace />
  }

  return <LoginPage />
}
