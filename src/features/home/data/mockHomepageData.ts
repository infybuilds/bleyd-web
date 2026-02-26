import type {
  HomeNotificationItem,
  NewsItem,
  ShopItem,
  TopBlader,
  TournamentListItem,
} from '../types/homepage'

export const newsItems: NewsItem[] = [
  {
    id: 'pbbl-2025',
    title: 'Successful PBBL Event',
    subtitle: 'City of Biñan, Laguna',
    dateLabel: 'Mar 20, 2025',
  },
  {
    id: 'ranking-update',
    title: 'New Duel Ranking Season',
    subtitle: 'National leaderboard refresh',
    dateLabel: 'Mar 25, 2025',
  },
  {
    id: 'organizer-call',
    title: 'Organizer Applications Open',
    subtitle: 'Tournament organizer onboarding',
    dateLabel: 'Apr 1, 2025',
  },
]

export const tournaments: TournamentListItem[] = [
  {
    id: 'ambagan-tournament',
    title: 'Ambagan Tournament',
    city: 'Muntinlupa City',
    dateLabel: 'Mar 15, 2025',
    organizer: 'K4zuto',
  },
  {
    id: 'whimsy-tournament',
    title: 'Whimsy Tournament',
    city: 'Mandaluyong City',
    dateLabel: 'Mar 19, 2025',
    organizer: 'Darth',
  },
  {
    id: 'aspakan-4',
    title: 'Aspakan 4',
    city: 'Las Piñas City',
    dateLabel: 'Mar 23, 2025',
    organizer: 'Matt',
  },
  {
    id: 'ghx-casual',
    title: 'GHX Casual',
    city: 'San Juan City',
    dateLabel: 'Mar 20, 2025',
    organizer: 'Beng',
  },
  {
    id: 'grand-seraphim',
    title: 'Grand Seraphim',
    city: 'Quezon City',
    dateLabel: 'Mar 20, 2025',
    organizer: 'Rain',
  },
]

export const topBladers: TopBlader[] = [
  { id: '1', rank: 1, name: 'Rob', city: 'Angeles City', points: '935 PTS' },
  { id: '2', rank: 2, name: 'Joper', city: 'Angeles City', points: '1,235 PTS' },
  {
    id: '3',
    rank: 3,
    name: 'Blengbong',
    city: 'Angeles City',
    points: '1,435 PTS',
  },
  { id: '4', rank: 4, name: 'Doge', city: 'Angeles City', points: '1,25 PTS' },
  { id: '5', rank: 5, name: 'Dream', city: 'Makati City', points: '865 PTS' },
]

export const shopItems: ShopItem[] = [
  { id: 'shop-1', name: 'Launcher Grip', priceLabel: 'Coming Soon', status: 'in_progress' },
  { id: 'shop-2', name: 'Arena Mat', priceLabel: 'Coming Soon', status: 'in_progress' },
  { id: 'shop-3', name: 'Blade Case', priceLabel: 'Coming Soon', status: 'in_progress' },
  { id: 'shop-4', name: 'Starter Pack', priceLabel: 'Coming Soon', status: 'in_progress' },
  { id: 'shop-5', name: 'Performance Tip', priceLabel: 'Coming Soon', status: 'in_progress' },
]

export const notificationItems: HomeNotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Your duel report received a moderator update',
    event: 'incident_report_decision_posted',
    createdAtLabel: '2m ago',
    isRead: false,
  },
  {
    id: 'notif-2',
    title: 'Tournament registration approved',
    event: 'tournament_registration_updated',
    createdAtLabel: '18m ago',
    isRead: false,
  },
  {
    id: 'notif-3',
    title: 'Organizer application submitted',
    event: 'organizer_request_submitted',
    createdAtLabel: '1d ago',
    isRead: true,
  },
]
