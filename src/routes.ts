import { type RouteConfig, route } from '@react-router/dev/routes'

export default [
  route('/', './routes/home.route.tsx'),
  route('login', './routes/login.route.tsx'),
  route('signup', './routes/signup.route.tsx'),
  route('admin', './routes/admin.route.tsx'),
  route('tournaments', './routes/tournaments.route.tsx'),
  route('events', './routes/events.route.tsx'),
  route('rankings', './routes/rankings.route.tsx'),
  route('ranking', './routes/ranking.route.tsx'),
  route('tournaments/:idOrSlug', './routes/tournament-detail.route.tsx'),
  route('dashboard', './routes/dashboard.route.tsx'),
  route('*', './routes/catch-all.route.tsx'),
] satisfies RouteConfig
