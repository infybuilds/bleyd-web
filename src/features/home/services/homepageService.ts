import { apiRequest, getApiBaseUrl } from '../../../services/http/client'
import { getStoredActiveProfileId } from '../../auth/utils/authSessionStorage'
import { resolveApiAssetUrl } from '../../../utils/asset-url'
import {
  fetchRankingBoardScores,
  invalidateRankingReadQueries,
  resolveRankingBoard,
  type RankingScoreResource,
} from '../../rankings/services/rankingReadService'
import { stripRichTextToPlainText } from '../../editorial/utils/richText'
import type {
  AnnouncementItem,
  HomeNotificationItem,
  HomePublicContent,
  NewsItem,
  SponsorItem,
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
  banner_url?: string | null
  format?: { name?: string | null } | null
  type?: { name?: string | null } | null
  organizer?: { blader_name?: string | null } | null
  organizer_user?: { blader_name?: string | null } | null
  city?: { name?: string | null } | string | null
  location?: { city?: string | null; name?: string | null } | null
}

type PublicNewsResource = {
  id: number | string
  title?: string | null
  summary?: string | null
  description?: string | null
  picture_url?: string | null
  date_label?: string | null
}

type PublicAnnouncementResource = {
  id: number | string
  title?: string | null
  content?: string | null
  date_label?: string | null
}

type PublicSponsorResource = {
  id: number | string
  name?: string | null
  description?: string | null
  picture_url?: string | null
}

type PublicContentFeedResponse = {
  news?: PublicNewsResource[]
  announcements?: PublicAnnouncementResource[]
  sponsors?: PublicSponsorResource[]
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
  blader_name?: string
}

type DuelChallengePayload = {
  invite_token?: string
  blader_name?: string
  duel_mode?: string
}

type DuelResultPayload = {
  result: 'win' | 'loss'
}

type DuelReportPayload = {
  message: string
  category?: string
}

type IncidentReportActionPayload = {
  message?: string
}

export type DuelParticipantResource = {
  id: number
  blader_name?: string | null
}

export type DuelResource = {
  id: number
  user_id: number
  challenger_id: number
  winner_user_id?: number | null
  loser_user_id?: number | null
  duel_code?: string | null
  status:
    | 'pending'
    | 'ready'
    | 'ongoing'
    | 'finalizing'
    | 'game_over'
    | 'invalid'
    | 'reported'
    | 'cancelled'
    | 'declined'
  duel_mode?: string | null
  started_at?: string | null
  ended_at?: string | null
  winner_validated?: boolean
  challenger_validated?: boolean
  actor_points_delta?: number | null
  result_conflict_count?: number
  timed_out?: boolean
  can_report_opponent?: boolean
  user?: DuelParticipantResource | null
  challenger?: DuelParticipantResource | null
}

export type CurrentDuelEnvelope = {
  data: DuelResource | null
  has_open_report: boolean
  open_report_id: number | null
}

export type HomepageFetchResult<T> = {
  data: T
  source: 'mock' | 'api'
}

export type DuelHistoryItem = {
  id: number
  duel_code?: string | null
  status: string
  result: 'win' | 'loss' | 'pending' | 'cancelled' | 'declined' | 'invalid' | 'reported'
  opponent: { id: number; blader_name?: string | null } | null
  points_delta: number | null
  duration_seconds?: number | null
  occurred_at?: string | null
  created_at?: string | null
}

export type DuelStreamStatePayload = {
  duel_id?: number | null
  status?: DuelResource['status'] | null
  server_time?: string
  data?: DuelResource | null
  has_open_report?: boolean
  open_report_id?: number | null
}

const homepageInFlightRequests = new Map<string, Promise<unknown>>()
const DEFAULT_DUEL_CURRENT_TIMEOUT_MS = 30000
const PUBLIC_CONTENT_CACHE_TTL_MS = 60_000

let cachedPublicContent: HomePublicContent | null = null
let cachedPublicContentAt = 0

function resolveDuelCurrentTimeoutMs() {
  const envTimeout = Number.parseInt(import.meta.env.VITE_DUEL_CURRENT_TIMEOUT_MS ?? '', 10)
  if (Number.isFinite(envTimeout) && envTimeout > 0) {
    return envTimeout
  }

  return DEFAULT_DUEL_CURRENT_TIMEOUT_MS
}

function withInFlightRequest<T>(key: string, factory: () => Promise<T>): Promise<T> {
  const existing = homepageInFlightRequests.get(key) as Promise<T> | undefined
  if (existing) {
    return existing
  }

  const requestPromise = factory().finally(() => {
    homepageInFlightRequests.delete(key)
  })

  homepageInFlightRequests.set(key, requestPromise as Promise<unknown>)

  return requestPromise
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

function formatTimeLabel(value?: string | null) {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return 'TBA'
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatTournamentLabel(value?: string | null) {
  const trimmed = value?.trim()
  if (!trimmed) {
    return 'TBA'
  }

  return trimmed
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export function formatTimeAgo(value?: string | null) {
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
    (typeof resource.city === 'object' ? resource.city?.name : resource.city) ??
    resource.location?.city ??
    resource.location?.name ??
    'TBA'

  return {
    id: String(resource.slug ?? resource.id),
    title: resource.title ?? 'Untitled Tournament',
    city,
    dateLabel: formatDateLabel(resource.starts_at),
    timeLabel: formatTimeLabel(resource.starts_at),
    formatLabel: formatTournamentLabel(resource.format?.name ?? resource.type?.name),
    bannerUrl: resolveApiAssetUrl(resource.banner_url ?? null),
    organizer: organizer?.blader_name ?? 'Unknown Organizer',
  }
}

function toNewsItem(resource: PublicNewsResource): NewsItem {
  const summary = resource.summary?.trim() || 'No summary available yet.'
  const bodyHtml = resource.description?.trim() || ''

  return {
    id: String(resource.id),
    title: resource.title?.trim() || 'Untitled News',
    summary,
    bodyHtml,
    dateLabel: resource.date_label?.trim() || 'Recently',
    imageUrl: resolveApiAssetUrl(resource.picture_url ?? null),
  }
}

function toAnnouncementItem(resource: PublicAnnouncementResource): AnnouncementItem {
  const contentHtml = resource.content?.trim() || ''
  const contentPreview = stripRichTextToPlainText(contentHtml) || 'No additional details available.'

  return {
    id: String(resource.id),
    title: resource.title?.trim() || 'Announcement',
    contentHtml,
    contentPreview,
    dateLabel: resource.date_label?.trim() || 'Recently',
  }
}

function toSponsorItem(resource: PublicSponsorResource): SponsorItem {
  return {
    id: String(resource.id),
    name: resource.name?.trim() || 'Sponsor',
    description: resource.description?.trim() || '',
    pictureUrl: resolveApiAssetUrl(resource.picture_url ?? null),
  }
}

function toTopBlader(item: RankingScoreResource, index: number): TopBlader {
  const user = item.user
  const pointsValue =
    typeof item.points === 'number' ? item.points.toString() : (item.points ?? '0')
  const city = user?.profile?.city ?? user?.city ?? item.city ?? 'Unknown City'
  const province = user?.province ?? ''
  const rankPosition = item.rank_position && item.rank_position > 0 ? item.rank_position : index + 1

  return {
    id: String(item.id),
    rank: rankPosition,
    name: user?.blader_name ?? 'Unknown Blader',
    city,
    province,
    points: `${pointsValue} PTS`,
    rawPoints: pointsValue,
    wins: item.wins ?? 0,
    losses: item.losses ?? 0,
    rankPosition,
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
  return withInFlightRequest('homepage:tournaments:per_page=3', async () => {
    const response = await apiRequest<DataEnvelope<TournamentResource[]>>('/tournaments?per_page=3', {
      signal,
    })

    return {
      data: (response.data ?? []).map(toTournamentListItem),
      source: 'api',
    }
  })
}

export async function fetchHomepagePublicContent(
  signal?: AbortSignal,
  options?: { bypassCache?: boolean },
): Promise<HomepageFetchResult<HomePublicContent>> {
  const shouldUseCache =
    !options?.bypassCache &&
    cachedPublicContent !== null &&
    Date.now() - cachedPublicContentAt < PUBLIC_CONTENT_CACHE_TTL_MS

  if (shouldUseCache) {
    return {
      data: cachedPublicContent,
      source: 'api',
    }
  }

  return withInFlightRequest('homepage:public-content', async () => {
    const response = await apiRequest<PublicContentFeedResponse>('/public-home', {
      signal,
    })

    const nextContent: HomePublicContent = {
      news: Array.isArray(response.news) ? response.news.map(toNewsItem) : [],
      announcements: Array.isArray(response.announcements)
        ? response.announcements.map(toAnnouncementItem)
        : [],
      sponsors: Array.isArray(response.sponsors) ? response.sponsors.map(toSponsorItem) : [],
    }

    cachedPublicContent = nextContent
    cachedPublicContentAt = Date.now()

    return {
      data: nextContent,
      source: 'api',
    }
  })
}

export async function fetchHomepageTopBladers(
  preferredBoardId?: string,
  signal?: AbortSignal,
  options?: { bypassCache?: boolean },
): Promise<HomepageFetchResult<TopBlader[]>> {
  if (options?.bypassCache) {
    await invalidateRankingReadQueries()
  }

  const selectedBoard = await resolveRankingBoard({
    preferredBoardId,
    activeOnly: true,
    signal,
  })

  if (!selectedBoard) {
    return { data: [], source: 'api' }
  }

  const { scores } = await fetchRankingBoardScores({
    boardId: selectedBoard.id,
    perPage: 5,
    sortBy: 'points',
    sortDir: 'desc',
    signal,
  })

  return {
    data: scores.map((item, index) => toTopBlader(item, index)),
    source: 'api',
  }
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

  return withInFlightRequest(`homepage:notifications:unread:${token}`, async () => {
    const response = await apiRequest<UnreadCountResponse>('/notifications/unread-count', {
      token,
      signal,
    })

    return {
      data: response.unread_count ?? response.count ?? 0,
      source: 'api',
    }
  })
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

  return withInFlightRequest(`duel:invite:${token}`, async () => {
    const response = await apiRequest<DataEnvelope<DuelInviteResponse>>('/duels/invite', { token })
    return { data: response.data ?? {}, source: 'api' }
  })
}

export async function fetchHomepageCurrentDuel(
  token: string | null,
  signal?: AbortSignal,
): Promise<HomepageFetchResult<CurrentDuelEnvelope>> {
  if (!token) {
    return {
      data: { data: null, has_open_report: false, open_report_id: null },
      source: 'api',
    }
  }

  return withInFlightRequest(`duel:current:${token}`, async () => {
    const response = await apiRequest<CurrentDuelEnvelope>('/duels/current', {
      token,
      signal,
      timeoutMs: resolveDuelCurrentTimeoutMs(),
    })

    return {
      data: {
        data: response.data ?? null,
        has_open_report: response.has_open_report ?? false,
        open_report_id: response.open_report_id ?? null,
      },
      source: 'api',
    }
  })
}

type OpenDuelStreamOptions = {
  onState: (payload: DuelStreamStatePayload) => void
  onError?: (error: Error) => void
  reconnectDelayMs?: number
}

export function openHomepageDuelStream(
  token: string | null,
  options: OpenDuelStreamOptions,
): () => void {
  if (!token) {
    return () => {}
  }

  const controller = new AbortController()
  const reconnectDelayMs = Math.max(250, options.reconnectDelayMs ?? 1000)

  let reconnectTimerId: number | null = null
  let isClosed = false

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      reconnectTimerId = window.setTimeout(() => {
        reconnectTimerId = null
        resolve()
      }, ms)
    })

  const processStream = async (response: Response) => {
    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('Duel stream unavailable: empty response body.')
    }

    const decoder = new TextDecoder()
    let buffer = ''
    let currentEvent = 'message'
    let currentData = ''

    const emit = () => {
      if (!currentData.trim()) {
        currentEvent = 'message'
        currentData = ''
        return
      }

      if (currentEvent === 'duel.state') {
        try {
          const payload = JSON.parse(currentData) as DuelStreamStatePayload
          options.onState(payload)
        } catch {
          // Ignore malformed payloads.
        }
      }

      currentEvent = 'message'
      currentData = ''
    }

    while (!isClosed && !controller.signal.aborted) {
      const { done, value } = await reader.read()
      if (done) {
        emit()
        return
      }

      buffer += decoder.decode(value, { stream: true })

      let lineBreakIndex = buffer.indexOf('\n')
      while (lineBreakIndex !== -1) {
        const rawLine = buffer.slice(0, lineBreakIndex)
        buffer = buffer.slice(lineBreakIndex + 1)

        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine

        if (line === '') {
          emit()
        } else if (line.startsWith(':')) {
          // heartbeat
        } else if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim() || 'message'
        } else if (line.startsWith('data:')) {
          const chunk = line.slice(5).trimStart()
          currentData = currentData ? `${currentData}\n${chunk}` : chunk
        }

        lineBreakIndex = buffer.indexOf('\n')
      }
    }
  }

  const start = async () => {
    while (!isClosed && !controller.signal.aborted) {
      try {
        const activeProfileId = getStoredActiveProfileId()
        const headers = new Headers({
          Accept: 'text/event-stream',
          'X-Requested-With': 'XMLHttpRequest',
        })

        if (activeProfileId && activeProfileId > 0) {
          headers.set('X-Active-Player-Profile', String(activeProfileId))
        }

        const response = await fetch(`${getApiBaseUrl()}/duels/stream`, {
          method: 'GET',
          headers,
          credentials: 'include',
          signal: controller.signal,
        })

        if (response.status === 401 || response.status === 403) {
          // Auth/session issue: stop stream attempts and let global auth flow handle it.
          return
        }

        if (response.status === 404 || response.status === 409) {
          // Stream intentionally unavailable in this environment (e.g. local single-worker server).
          return
        }

        if (!response.ok) {
          throw new Error(`Duel stream request failed: HTTP ${response.status}`)
        }

        await processStream(response)
      } catch (error) {
        if (controller.signal.aborted || isClosed) {
          return
        }

        if (error instanceof Error) {
          options.onError?.(error)
        } else {
          options.onError?.(new Error('Duel stream disconnected.'))
        }
      }

      if (!isClosed && !controller.signal.aborted) {
        await wait(reconnectDelayMs)
      }
    }
  }

  void start()

  return () => {
    isClosed = true
    controller.abort()
    if (reconnectTimerId !== null) {
      window.clearTimeout(reconnectTimerId)
      reconnectTimerId = null
    }
  }
}

export async function createHomepageDuelChallenge(
  token: string | null,
  payload: DuelChallengePayload,
): Promise<HomepageFetchResult<DuelResource>> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  const response = await apiRequest<DataEnvelope<DuelResource>>(
    '/duels/challenges',
    { method: 'POST', token, body: payload },
  )

  if (!response.data) {
    throw new Error('Unable to create duel challenge.')
  }

  return { data: response.data, source: 'api' }
}

async function postDuelAction(
  token: string | null,
  battleId: number,
  action: 'accept' | 'decline' | 'start' | 'cancel' | 'end' | 'result' | 'report',
  body?: Record<string, unknown>,
): Promise<HomepageFetchResult<DuelResource>> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  const response = await apiRequest<DataEnvelope<DuelResource>>(
    `/duels/${battleId}/${action}`,
    { method: 'POST', token, body },
  )

  if (!response.data) {
    throw new Error('Unable to update duel state.')
  }

  return { data: response.data, source: 'api' }
}

export async function acceptHomepageDuel(
  token: string | null,
  battleId: number,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'accept')
}

export async function declineHomepageDuel(
  token: string | null,
  battleId: number,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'decline')
}

export async function startHomepageDuel(
  token: string | null,
  battleId: number,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'start')
}

export async function cancelHomepageDuel(
  token: string | null,
  battleId: number,
  options?: { forceEnd?: boolean; voidOnClose?: boolean },
): Promise<HomepageFetchResult<DuelResource>> {
  const body: Record<string, unknown> = {}
  if (options?.forceEnd) {
    body.force_end = true
  }
  if (options?.voidOnClose) {
    body.void_on_close = true
  }

  return postDuelAction(
    token,
    battleId,
    'cancel',
    Object.keys(body).length > 0 ? body : undefined,
  )
}

export async function endHomepageDuel(
  token: string | null,
  battleId: number,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'end')
}

export async function submitHomepageDuelResult(
  token: string | null,
  battleId: number,
  payload: DuelResultPayload,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'result', payload)
}

export async function reportHomepageDuelIncident(
  token: string | null,
  battleId: number,
  payload: DuelReportPayload,
): Promise<HomepageFetchResult<DuelResource>> {
  return postDuelAction(token, battleId, 'report', payload)
}

export async function appealIncidentReport(
  token: string | null,
  reportId: number,
  payload: IncidentReportActionPayload,
): Promise<void> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  await apiRequest(`/incidents/reports/${reportId}/appeal`, {
    method: 'POST',
    token,
    body: payload,
  })
}

export async function concedeIncidentReport(
  token: string | null,
  reportId: number,
  payload: IncidentReportActionPayload,
): Promise<void> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  await apiRequest(`/incidents/reports/${reportId}/admit`, {
    method: 'POST',
    token,
    body: payload,
  })
}

export async function fetchDuelHistory(
  token: string | null,
  signal?: AbortSignal,
): Promise<HomepageFetchResult<DuelHistoryItem[]>> {
  if (!token) {
    return { data: [], source: 'api' }
  }

  const response = await apiRequest<DataEnvelope<DuelHistoryItem[]>>(
    '/duels/history?per_page=10',
    { token, signal },
  )

  return { data: response.data ?? [], source: 'api' }
}
