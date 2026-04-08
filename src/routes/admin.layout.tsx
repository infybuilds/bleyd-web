import { Outlet, useSearchParams, Navigate } from 'react-router'

import { canAccessAdminPanel } from '../features/auth/policies/authPolicy'
import { AdminLayout } from '../components/layouts/AdminLayout'
import { useAppSelector } from '../store/hooks'
import { ProtectedRoute } from './ProtectedRoute'
import { routePaths } from './route-paths'

export default function AdminLayoutRoute() {
  const authSession = useAppSelector((state) => state.auth)
  const isAllowed = canAccessAdminPanel(authSession)
  const redirectTo = authSession.isAuthenticated ? routePaths.dashboard : routePaths.login

  const [searchParams] = useSearchParams()
  const legacySection = searchParams.get('section')

  // Backward compat: redirect old ?section= URLs to nested routes
  if (legacySection) {
    const sectionMap: Record<string, string> = {
      requests: routePaths.adminRequests,
      reports: routePaths.adminReports,
      organizers: routePaths.adminOrganizers,
      players: routePaths.adminPlayers,
      appeals: routePaths.adminReports,
    }
    const target = sectionMap[legacySection]
    if (target) {
      return <Navigate to={target} replace />
    }
  }

  return (
    <ProtectedRoute isAllowed={isAllowed} redirectTo={redirectTo}>
      <AdminLayout>
        <Outlet />
      </AdminLayout>
    </ProtectedRoute>
  )
}
