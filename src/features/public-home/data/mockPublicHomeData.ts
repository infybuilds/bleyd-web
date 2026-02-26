export type PublicHomeNewsTeaser = {
  id: string
  title: string
  subtitle: string
  dateLabel: string
}

export type PublicHomeTournamentTeaser = {
  id: string
  title: string
  city: string
  dateLabel: string
}

export type PublicHomeRankingTeaser = {
  id: string
  rank: number
  name: string
  pointsLabel: string
  city: string
}

export const publicHomeNewsTeasers: PublicHomeNewsTeaser[] = [
  {
    id: 'news-1',
    title: 'National Duel Season Opens',
    subtitle: 'Registration guidance and format overview',
    dateLabel: 'Mar 2026',
  },
  {
    id: 'news-2',
    title: 'Organizer Spotlight Program',
    subtitle: 'Support for local tournament organizers',
    dateLabel: 'Apr 2026',
  },
  {
    id: 'news-3',
    title: 'Safety & Fair Play Update',
    subtitle: 'Rules and reporting standards refresh',
    dateLabel: 'May 2026',
  },
]

export const publicHomeTournamentTeasers: PublicHomeTournamentTeaser[] = [
  {
    id: 'tournament-1',
    title: 'Ambagan Tournament',
    city: 'Muntinlupa City',
    dateLabel: 'Mar 15, 2026',
  },
  {
    id: 'tournament-2',
    title: 'Whimsy Tournament',
    city: 'Mandaluyong City',
    dateLabel: 'Mar 19, 2026',
  },
  {
    id: 'tournament-3',
    title: 'GHX Casual',
    city: 'San Juan City',
    dateLabel: 'Mar 20, 2026',
  },
]

export const publicHomeRankingTeasers: PublicHomeRankingTeaser[] = [
  {
    id: 'rank-1',
    rank: 1,
    name: 'Blengbong',
    city: 'Angeles City',
    pointsLabel: '1,435 PTS',
  },
  {
    id: 'rank-2',
    rank: 2,
    name: 'Joper',
    city: 'Angeles City',
    pointsLabel: '1,235 PTS',
  },
  {
    id: 'rank-3',
    rank: 3,
    name: 'Doge',
    city: 'Angeles City',
    pointsLabel: '1,125 PTS',
  },
]
