import { Navigate } from 'react-router'

import { routePaths } from '../route-paths'

export default function AdminIndexRoute() {
  return <Navigate to={routePaths.adminRequests} replace />
}
