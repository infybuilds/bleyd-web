import { apiRequest, getApiBaseUrl } from '../../../services/http/client'
import { resolveApiAssetUrl } from '../../../utils/asset-url'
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
  banner_url?: string | null
  format?: { name?: string | null } | null
  type?: { name?: string | null } | null
  organizer?: { username?: string | null; name?: string | null } | null
  organizer_user?: { username?: string | null; name?: string | null } | null
  city?: { name?: string | null } | string | null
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
  username?: string
}

type DuelChallengePayload = {
  invite_token?: string
  username?: string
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
  username?: string | null
  name?: string | null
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

export type DuelStreamStatePayload = {
  duel_id?: number | null
  status?: DuelResource['status'] | null
  server_time?: string
  data?: DuelResource | null
  has_open_report?: boolean
  open_report_id?: number | null
}

const topBladersSessionCache = new Map<string, HomepageFetchResult<TopBlader[]>>()
const homepageInFlightRequests = new Map<string, Promise<unknown>>()
let resolvedHomepageRankingBoardId: string | null = null
const DEFAULT_DUEL_CURRENT_TIMEOUT_MS = 30000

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
    organizer:
      organizer?.username ??
      organizer?.name ??
      'Unknown Organizer',
  }
}

function toTopBlader(item: RankingScoreResource, index: number): TopBlader {
  const user = item.user
  const pointsValue =
    typeof item.points === 'number' ? item.points.toString() : (item.points ?? '0')

  return {
    id: String(item.id),
    rank: item.rank_position && item.rank_position > 0 ? item.rank_position : index + 1,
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
  return withInFlightRequest('homepage:tournaments:per_page=5', async () => {
    const response = await apiRequest<DataEnvelope<TournamentResource[]>>('/tournaments?per_page=5', {
      signal,
    })

    return {
      data: (response.data ?? []).map(toTournamentListItem),
      source: 'api',
    }
  })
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

  const requestKey = `homepage:topbladers:${cacheKey}`
  return withInFlightRequest(requestKey, async () => {
    const explicitBoardId = preferredBoardId?.trim()
    const cachedBoardId = resolvedHomepageRankingBoardId?.trim()
    let selectedBoardId = explicitBoardId || cachedBoardId

    if (!selectedBoardId) {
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

      selectedBoardId = String(selectedBoard.id)
      resolvedHomepageRankingBoardId = selectedBoardId
    }

    const scoresResponse = await apiRequest<DataEnvelope<RankingScoreResource[]>>(
      `/rankings/boards/${selectedBoardId}/scores?sort_by=points&sort_dir=desc&per_page=5`,
      { signal },
    )

    const result = {
      data: (scoresResponse.data ?? []).map((item, index) => toTopBlader(item, index)),
      source: 'api',
    } satisfies HomepageFetchResult<TopBlader[]>

    topBladersSessionCache.set(cacheKey, result)

    return result
  })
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
        const response = await fetch(`${getApiBaseUrl()}/duels/stream`, {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
          },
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
