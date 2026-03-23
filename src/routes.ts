import { type RouteConfig, route } from '@react-router/dev/routes'

export default [
  route('/', './routes/home.route.tsx'),
  route('login', './routes/login.route.tsx'),
  route('signup', './routes/signup.route.tsx'),
  route('forgot-password', './routes/forgot-password.route.tsx'),
  route('reset-password', './routes/reset-password.route.tsx'),
  route('admin', './routes/admin.route.tsx'),
  route('tournaments', './routes/tournaments.route.tsx'),
  route('events', './routes/events.route.tsx'),
  route('tournaments/create', './routes/tournament-create.route.tsx'),
  route('rankings', './routes/rankings.route.tsx'),
  route('ranking', './routes/ranking.route.tsx'),
  route('tournaments/:idOrSlug', './routes/tournament-detail.route.tsx'),
  route('tournaments/:idOrSlug/edit', './routes/tournament-edit.route.tsx'),
  route('dashboard', './routes/dashboard.route.tsx'),
  route('duel-history', './routes/duel-history.route.tsx'),
  route('parent', './routes/parent-dashboard.route.tsx'),
  route('parent-requests', './routes/parent-requests.route.tsx'),
  route('profile', './routes/profile.route.tsx'),
  route('my-reports', './routes/my-reports.route.tsx'),
  route('*', './routes/catch-all.route.tsx'),
] satisfies RouteConfig
