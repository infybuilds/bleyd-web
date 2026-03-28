import { Navigate } from 'react-router'

import { canAccessAdminPanel } from '../features/auth/policies/authPolicy'
import { SignupPage } from '../pages/SignupPage'
import { useAppSelector } from '../store/hooks'
import { AuthRoutePending } from './AuthRoutePending'
import { routePaths } from './route-paths'

export default function SignupRoute() {
  const authSession = useAppSelector((state) => state.auth)

  if (!authSession.isBootstrapped) {
    return <AuthRoutePending />
  }

  if (authSession.isAuthenticated) {
    if (canAccessAdminPanel(authSession)) {
      return <Navigate to={routePaths.admin} replace />
    }

    return <Navigate to={routePaths.dashboard} replace />
  }

  return <SignupPage />
}
