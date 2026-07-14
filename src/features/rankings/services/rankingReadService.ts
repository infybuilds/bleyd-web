import { queryOptions } from '@tanstack/react-query'

import { queryClient } from '../../../lib/query-client'
import { withExternalAbortSignal } from '../../../lib/query-helpers'
import { apiRequest } from '../../../services/http/client'

type DataEnvelope<T> = {
  data: T
}

type ScoresEnvelope = {
  data?: RankingScoreResource[]
  meta?: {
    total_players?: number | null
  } | null
}

export type RankingBoardScoresResult = {
  scores: RankingScoreResource[]
  totalPlayers: number | null
}

export type RankingBoardResource = {
  id: number | string
  name?: string | null
  is_active?: boolean | null
  season_key?: string | null
  ruleset?: {
    code?: string | null
    name?: string | null
  } | null
}

export type RankingScoreResource = {
  id: number | string
  user_id?: number | null
  rank_position?: number | null
  points?: string | number | null
  wins?: number | null
  losses?: number | null
  draws?: number | null
  matches_played?: number | null
  user?: {
    id?: number | null
    blader_name?: string | null
    city?: string | null
    province?: string | null
    profile_image_url?: string | null
    suspended_at?: string | null
    profile?: { city?: string | null } | null
  } | null
  city?: string | null
}

type RankingBoardFilters = {
  activeOnly: boolean
  perPage: number
}

type RankingScoreFilters = {
  boardId: string
  perPage: number
  sortBy: string
  sortDir: 'asc' | 'desc'
  includeUnranked: boolean
  regionId: number | null
  provinceId: number | null
  cityId: number | null
}

export type FetchRankingBoardsOptions = Partial<RankingBoardFilters> & {
  signal?: AbortSignal
}

export type FetchRankingBoardScoresOptions = Partial<Omit<RankingScoreFilters, 'boardId'>> & {
  boardId: number | string
  signal?: AbortSignal
}

export type ResolveRankingBoardOptions = Partial<Omit<RankingBoardFilters, 'perPage'>> & {
  preferredBoardId?: number | string | null
  rulesetCode?: string | null
  perPage?: number
  fallbackToFirst?: boolean
  signal?: AbortSignal
}

const DEFAULT_RANKING_BOARD_PER_PAGE = 100
const DEFAULT_RANKING_SCORE_PER_PAGE = 100
const RANKING_BOARD_STALE_TIME_MS = 5 * 60 * 1000
const RANKING_SCORE_STALE_TIME_MS = 60 * 1000

const rankingQueryKeys = {
  boards: (filters: RankingBoardFilters) => ['rankings', 'boards', filters] as const,
  scores: (filters: RankingScoreFilters) => ['rankings', 'scores', filters] as const,
}

function normalizePerPage(value: number | undefined, fallback: number) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value)
  }

  return fallback
}

function buildSearchParams(params: Record<string, string | number | boolean | undefined>) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue
    }

    searchParams.set(key, String(value))
  }

  return searchParams.toString()
}

async function requestRankingBoards(
  filters: RankingBoardFilters,
  signal?: AbortSignal,
): Promise<RankingBoardResource[]> {
  const query = buildSearchParams({
    per_page: filters.perPage,
    is_active: filters.activeOnly ? 1 : undefined,
  })

  const response = await apiRequest<DataEnvelope<RankingBoardResource[]>>(
    `/rankings/boards?${query}`,
    { signal },
  )

  return response.data ?? []
}

async function requestRankingBoardScores(
  filters: RankingScoreFilters,
  signal?: AbortSignal,
): Promise<RankingBoardScoresResult> {
  const query = buildSearchParams({
    per_page: filters.perPage,
    sort_by: filters.sortBy,
    sort_dir: filters.sortDir,
    include_unranked: filters.includeUnranked ? 1 : undefined,
    region_id: filters.regionId ?? undefined,
    province_id: filters.provinceId ?? undefined,
    city_id: filters.cityId ?? undefined,
  })

  const response = await apiRequest<ScoresEnvelope>(
    `/rankings/boards/${filters.boardId}/scores?${query}`,
    { signal },
  )

  const rawTotal = response.meta?.total_players
  const totalPlayers =
    typeof rawTotal === 'number' && Number.isFinite(rawTotal) ? rawTotal : null

  return {
    scores: response.data ?? [],
    totalPlayers,
  }
}

export function getRankingBoardsQueryOptions(options: Omit<FetchRankingBoardsOptions, 'signal'> = {}) {
  const filters: RankingBoardFilters = {
    activeOnly: options.activeOnly === true,
    perPage: normalizePerPage(options.perPage, DEFAULT_RANKING_BOARD_PER_PAGE),
  }

  return queryOptions({
    queryKey: rankingQueryKeys.boards(filters),
    staleTime: RANKING_BOARD_STALE_TIME_MS,
    queryFn: ({ signal }) => requestRankingBoards(filters, signal),
  })
}

export function getRankingBoardScoresQueryOptions(
  options: Omit<FetchRankingBoardScoresOptions, 'signal'>,
) {
  const filters: RankingScoreFilters = {
    boardId: String(options.boardId),
    perPage: normalizePerPage(options.perPage, DEFAULT_RANKING_SCORE_PER_PAGE),
    sortBy: options.sortBy?.trim() || 'points',
    sortDir: options.sortDir === 'asc' ? 'asc' : 'desc',
    includeUnranked: options.includeUnranked === true,
    regionId: options.regionId ?? null,
    provinceId: options.provinceId ?? null,
    cityId: options.cityId ?? null,
  }

  return queryOptions({
    queryKey: rankingQueryKeys.scores(filters),
    staleTime: RANKING_SCORE_STALE_TIME_MS,
    queryFn: ({ signal }) => requestRankingBoardScores(filters, signal),
  })
}

export function fetchRankingBoards(options: FetchRankingBoardsOptions = {}) {
  const { signal, ...queryOptionsInput } = options

  return withExternalAbortSignal(
    queryClient.fetchQuery(getRankingBoardsQueryOptions(queryOptionsInput)),
    signal,
  )
}

export function fetchRankingBoardScores(options: FetchRankingBoardScoresOptions) {
  const { signal, ...queryOptionsInput } = options

  return withExternalAbortSignal(
    queryClient.fetchQuery(getRankingBoardScoresQueryOptions(queryOptionsInput)),
    signal,
  )
}

export async function resolveRankingBoard(
  options: ResolveRankingBoardOptions = {},
): Promise<RankingBoardResource | null> {
  const boards = await fetchRankingBoards({
    activeOnly: options.activeOnly,
    perPage: options.perPage,
    signal: options.signal,
  })
  const preferredBoardId = options.preferredBoardId != null
    ? String(options.preferredBoardId).trim()
    : ''
  const rulesetCode = options.rulesetCode?.trim().toLowerCase() ?? ''

  const preferredBoard = preferredBoardId
    ? boards.find((board) => String(board.id) === preferredBoardId)
    : undefined

  const matchingRulesetBoard = rulesetCode
    ? boards.find(
        (board) =>
          board.ruleset?.code?.trim().toLowerCase() === rulesetCode &&
          board.is_active !== false,
      ) ??
      boards.find((board) => board.ruleset?.code?.trim().toLowerCase() === rulesetCode)
    : undefined

  const activeBoard = boards.find((board) => board.is_active !== false)
  const fallbackBoard = options.fallbackToFirst === false ? null : (boards[0] ?? null)

  return preferredBoard ?? matchingRulesetBoard ?? activeBoard ?? fallbackBoard
}

export function invalidateRankingReadQueries() {
  return queryClient.invalidateQueries({ queryKey: ['rankings'] })
}
