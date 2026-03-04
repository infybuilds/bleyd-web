import { Navigate } from 'react-router'

import { routePaths } from './route-paths'

export default function RankingAliasRoute() {
  return <Navigate to={routePaths.rankings} replace />
}
