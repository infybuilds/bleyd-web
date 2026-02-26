import { type RouteConfig, route } from '@react-router/dev/routes'

export default [
  route('/', './pages/HomePage.tsx'),
  route('rankings', './pages/RankingsPage.tsx'),
  route('events', './pages/EventsPage.tsx'),
  route('login', './pages/LoginPage.tsx'),
  route('signup', './pages/SignupPage.tsx'),
  route('tournaments/:idOrSlug', './pages/TournamentDetailPage.tsx'),
  route('dashboard', './routes/dashboard.route.tsx'),
  route('app', './routes/app.route.tsx'),
  route('404', './pages/NotFoundPage.tsx'),
  route('*', './routes/catch-all.route.tsx'),
] satisfies RouteConfig
