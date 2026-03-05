import { ProfileSettingsPage } from '../pages/ProfileSettingsPage'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function ProfileRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = authSession.isAuthenticated

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={routePaths.login}>
      <ProfileSettingsPage />
    </ProtectedRoute>
  )
}
