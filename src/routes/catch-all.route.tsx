import { Navigate } from 'react-router'

import { routePaths } from './route-paths'

export default function CatchAllRoute() {
  return <Navigate to={routePaths.notFound} replace />
}
