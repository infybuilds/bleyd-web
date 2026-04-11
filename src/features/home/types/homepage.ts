export type NewsItem = {
  id: string
  title: string
  summary: string
  bodyHtml: string
  dateLabel: string
  imageUrl?: string | null
}

export type AnnouncementItem = {
  id: string
  title: string
  contentHtml: string
  contentPreview: string
  dateLabel: string
}

export type SponsorItem = {
  id: string
  name: string
  description: string
  pictureUrl?: string | null
}

export type HomePublicContent = {
  news: NewsItem[]
  announcements: AnnouncementItem[]
  sponsors: SponsorItem[]
}

export type TournamentListItem = {
  id: string
  title: string
  city: string
  dateLabel: string
  timeLabel?: string
  formatLabel?: string
  bannerUrl?: string | null
  organizer: string
}

export type TopBlader = {
  id: string
  rank: number
  name: string
  city: string
  province?: string
  points: string
  rawPoints?: string
  wins?: number
  losses?: number
  rankPosition?: number | null
}

export type ShopItem = {
  id: string
  name: string
  priceLabel: string
  status: 'in_progress'
}

export type HomeRole =
  | 'guest'
  | 'player'
  | 'organizer'
  | 'admin'
  | 'moderator'
  | 'parent'

export type HomeViewer = {
  role: HomeRole
  displayName?: string
  points?: number
}

export type HomeNotificationItem = {
  id: string
  title: string
  event: string
  createdAtLabel: string
  isRead: boolean
}

export type AsyncModuleStatus = 'idle' | 'loading' | 'success' | 'error'

export type ModuleState<T> = {
  status: AsyncModuleStatus
  data: T
  source: 'mock' | 'api'
  errorMessage?: string
}
