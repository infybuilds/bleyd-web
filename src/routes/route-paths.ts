export const routePaths = {
  home: '/',
  dashboard: '/dashboard',
  login: '/login',
  signup: '/signup',
  rankings: '/rankings',
  events: '/events',
  app: '/app',
  tournamentDetailPattern: '/tournaments/:idOrSlug',
  tournamentDetail: (idOrSlug: string) => `/tournaments/${idOrSlug}`,
  notFound: '/404',
} as const
