import { apiRequest } from '../../../services/http/client'
import type {
  HomeNotificationItem,
  TopBlader,
  TournamentListItem,
} from '../types/homepage'

type DataEnvelope<T> = {
  data: T
}

type TournamentResource = {
  id: number | string
  slug?: string | null
  title?: string | null
  starts_at?: string | null
  organizer?: { username?: string | null; name?: string | null } | null
  organizer_user?: { username?: string | null; name?: string | null } | null
  city?: string | null
  location?: { city?: string | null; name?: string | null } | null
}

type RankingBoardResource = {
  id: number | string
  is_active?: boolean
}

type RankingScoreResource = {
  id: number | string
  rank_position?: number | null
  points?: string | number | null
  user?: {
    username?: string | null
    display_name?: string | null
    city?: string | null
    profile?: { city?: string | null } | null
  } | null
  city?: string | null
}

type UserNotificationResource = {
  id: number | string
  event?: string | null
  title?: string | null
  created_at?: string | null
  read_at?: string | null
}

type UnreadCountResponse = {
  unread_count?: number
  count?: number
}

type DuelInviteResponse = {
  invite_token?: string
  invite_url?: string
}

export type HomepageFetchResult<T> = {
  data: T
  source: 'mock' | 'api'
}

const topBladersSessionCache = new Map<string, HomepageFetchResult<TopBlader[]>>()

function topBladersCacheKey(preferredBoardId?: string) {
  return preferredBoardId ? `preferred:${preferredBoardId}` : 'preferred:auto'
}

function formatDateLabel(value?: string | null) {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function formatTimeAgo(value?: string | null) {
  if (!value) {
    return 'Recently'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'Recently'
  }

  const diffMs = Date.now() - date.getTime()
  const diffMinutes = Math.max(1, Math.round(diffMs / 60000))

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`
  }

  const diffHours = Math.round(diffMinutes / 60)
  if (diffHours < 24) {
    return `${diffHours}h ago`
  }

  const diffDays = Math.round(diffHours / 24)
  return `${diffDays}d ago`
}

function toTournamentListItem(resource: TournamentResource): TournamentListItem {
  const organizer = resource.organizer ?? resource.organizer_user
  const city =
    resource.city ??
    resource.location?.city ??
    resource.location?.name ??
    'TBA'

  return {
    id: String(resource.slug ?? resource.id),
    title: resource.title ?? 'Untitled Tournament',
    city,
    dateLabel: formatDateLabel(resource.starts_at),
    organizer:
      organizer?.username ??
      organizer?.name ??
      'Unknown Organizer',
  }
}

function toTopBlader(item: RankingScoreResource): TopBlader {
  const user = item.user
  const pointsValue =
    typeof item.points === 'number' ? item.points.toString() : (item.points ?? '0')

  return {
    id: String(item.id),
    rank: item.rank_position ?? 0,
    name: user?.display_name ?? user?.username ?? 'Unknown Blader',
    city: user?.profile?.city ?? user?.city ?? item.city ?? 'Unknown City',
    points: `${pointsValue} PTS`,
  }
}

function toNotificationItem(item: UserNotificationResource): HomeNotificationItem {
  return {
    id: String(item.id),
    title: item.title ?? 'Notification update',
    event: item.event ?? 'notification_event',
    createdAtLabel: formatTimeAgo(item.created_at),
    isRead: Boolean(item.read_at),
  }
}

export async function fetchHomepageTournaments(
  signal?: AbortSignal,
): Promise<HomepageFetchResult<TournamentListItem[]>> {
  const response = await apiRequest<DataEnvelope<TournamentResource[]>>('/tournaments?per_page=5', {
    signal,
  })

  return {
    data: (response.data ?? []).map(toTournamentListItem),
    source: 'api',
  }
}

export async function fetchHomepageTopBladers(
  preferredBoardId?: string,
  signal?: AbortSignal,
  options?: { bypassCache?: boolean },
): Promise<HomepageFetchResult<TopBlader[]>> {
  const cacheKey = topBladersCacheKey(preferredBoardId)

  if (!options?.bypassCache) {
    const cached = topBladersSessionCache.get(cacheKey)
    if (cached) {
      return cached
    }
  }

  const boardsResponse = await apiRequest<DataEnvelope<RankingBoardResource[]>>(
    '/rankings/boards?is_active=1&per_page=10',
    { signal },
  )

  const boards = boardsResponse.data ?? []
  const selectedBoard =
    boards.find((board) => String(board.id) === preferredBoardId) ??
    boards.find((board) => board.is_active !== false) ??
    boards[0]

  if (!selectedBoard) {
    const emptyResult = { data: [], source: 'api' } satisfies HomepageFetchResult<TopBlader[]>
    topBladersSessionCache.set(cacheKey, emptyResult)
    return emptyResult
  }

  const scoresResponse = await apiRequest<DataEnvelope<RankingScoreResource[]>>(
    `/rankings/boards/${selectedBoard.id}/scores?sort_by=points&sort_dir=desc&per_page=5`,
    { signal },
  )

  const result = {
    data: (scoresResponse.data ?? []).map(toTopBlader),
    source: 'api',
  } satisfies HomepageFetchResult<TopBlader[]>

  topBladersSessionCache.set(cacheKey, result)

  return result
}

export async function fetchHomepageNotifications(
  token: string | null,
  signal?: AbortSignal,
): Promise<HomepageFetchResult<HomeNotificationItem[]>> {
  if (!token) {
    return { data: [], source: 'api' }
  }

  const response = await apiRequest<DataEnvelope<UserNotificationResource[]>>(
    '/notifications?status=unread&per_page=5',
    { token, signal },
  )

  return { data: (response.data ?? []).map(toNotificationItem), source: 'api' }
}

export async function fetchHomepageNotificationUnreadCount(
  token: string | null,
  signal?: AbortSignal,
): Promise<HomepageFetchResult<number>> {
  if (!token) {
    return { data: 0, source: 'api' }
  }

  const response = await apiRequest<UnreadCountResponse>('/notifications/unread-count', {
    token,
    signal,
  })

  return {
    data: response.unread_count ?? response.count ?? 0,
    source: 'api',
  }
}

export async function markHomepageNotificationRead(
  id: string,
  token: string | null,
): Promise<void> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  await apiRequest(`/notifications/${id}/read`, { method: 'PATCH', token })
}

export async function markHomepageNotificationsReadAll(
  token: string | null,
): Promise<void> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  await apiRequest('/notifications/read-all', { method: 'PATCH', token })
}

export async function requestHomepageDuelInvite(
  token: string | null,
): Promise<HomepageFetchResult<DuelInviteResponse>> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  const response = await apiRequest<DuelInviteResponse>('/duels/invite', { token })
  return { data: response, source: 'api' }
}
