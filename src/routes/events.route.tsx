import { Navigate } from 'react-router'

import { routePaths } from './route-paths'

export default function EventsAliasRoute() {
  return <Navigate to={routePaths.tournaments} replace />
}
