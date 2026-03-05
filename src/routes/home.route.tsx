import { Navigate } from 'react-router'

import { canAccessAdminPanel } from '../features/auth/policies/authPolicy'
import { HomePage } from '../pages/HomePage'
import { useAppSelector } from '../store/hooks'
import { routePaths } from './route-paths'

export default function HomeRoute() {
  const authSession = useAppSelector((state) => state.auth)

  if (canAccessAdminPanel(authSession)) {
    return <Navigate to={routePaths.admin} replace />
  }

  return <HomePage />
}
