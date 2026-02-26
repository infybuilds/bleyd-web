import { Link } from 'react-router-dom'

import { MainLayout } from '../components/layouts/MainLayout'
import { routePaths } from '../routes/route-paths'

export function NotFoundPage() {
  return (
    <MainLayout>
      <h1>Page Not Found</h1>
      <p>The route you requested does not exist.</p>
      <p>
        <Link to={routePaths.home}>Go back home</Link>
      </p>
    </MainLayout>
  )
}

export default NotFoundPage
