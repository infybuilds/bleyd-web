/**
 * publicHomeService.ts
 *
 * Unauthenticated (guest/public) data fetch functions for the public home page.
 * These functions do NOT require an auth token. All endpoints called here are
 * outside the auth:sanctum middleware group on the backend.
 *
 * Endpoints used:
 *   GET /api/v1/tournaments                        — public, no auth required
 *   GET /api/v1/rankings/boards                    — public, no auth required
 *   GET /api/v1/rankings/boards/{id}/scores        — public, no auth required
 */

import type {
  PublicHomeRankingTeaser,
  PublicHomeTournamentTeaser,
} from '../data/mockPublicHomeData'
import { apiRequest } from '../../../services/http/client'

// ---------------------------------------------------------------------------
// Private resource shapes (matches TournamentResource / RankingScoreResource
// fields actually returned by the API — see api/app/Http/Resources/Api/V1/)
// ---------------------------------------------------------------------------

type DataEnvelope<T> = { data: T }

type TournamentResource = {
  id: number | string
  slug?: string | null
  title?: string | null
  starts_at?: string | null
  city?: { name?: string | null } | null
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
    /** API field is `name`, not `display_name` — confirmed in RankingScoreResource.php */
    name?: string | null
    username?: string | null
    /** city is already the city name string when the user address relation is loaded */
    city?: string | null
  } | null
}

// ---------------------------------------------------------------------------
// Normalizer helpers
// ---------------------------------------------------------------------------

function formatDateLabel(value?: string | null): string {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'TBA'
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function toPublicTournamentTeaser(
  resource: TournamentResource,
): PublicHomeTournamentTeaser {
  return {
    id: String(resource.slug ?? resource.id),
    title: resource.title ?? 'Untitled Tournament',
    city: resource.city?.name ?? 'TBA',
    dateLabel: formatDateLabel(resource.starts_at),
  }
}

function toPublicRankingTeaser(
  item: RankingScoreResource,
  index: number,
): PublicHomeRankingTeaser {
  const points =
    typeof item.points === 'number'
      ? item.points.toString()
      : (item.points ?? '0')

  return {
    id: String(item.id),
    rank:
      item.rank_position != null && item.rank_position > 0
        ? item.rank_position
        : index + 1,
    name: item.user?.name ?? item.user?.username ?? 'Unknown Blader',
    city: item.user?.city ?? 'Unknown City',
    pointsLabel: `${points} PTS`,
  }
}

// ---------------------------------------------------------------------------
// Public fetch functions — no auth token, errors return empty array
// ---------------------------------------------------------------------------

/**
 * Fetches up to 5 upcoming tournaments sorted by start date ascending.
 * No status filter is applied because the backend only accepts a single
 * status value and there is no "upcoming" virtual filter. BE-01 (P2 backlog)
 * tracks adding multi-status filtering to the API.
 */
export async function fetchPublicHomeUpcomingTournaments(
  signal?: AbortSignal,
): Promise<PublicHomeTournamentTeaser[]> {
  try {
    const response = await apiRequest<DataEnvelope<TournamentResource[]>>(
      '/tournaments?sort_by=starts_at&sort_dir=asc&per_page=5',
      { signal },
    )

    return (response.data ?? []).map(toPublicTournamentTeaser)
  } catch {
    return []
  }
}

/**
 * Fetches the top 5 bladers by points from the first active ranking board.
 * Performs two sequential requests: board discovery then scores fetch.
 * Returns an empty array if no active board is found or either request fails.
 */
export async function fetchPublicHomeTopBladers(
  signal?: AbortSignal,
): Promise<PublicHomeRankingTeaser[]> {
  try {
    const boardsResponse = await apiRequest<DataEnvelope<RankingBoardResource[]>>(
      '/rankings/boards?is_active=1&per_page=10',
      { signal },
    )

    const boards = boardsResponse.data ?? []
    const selectedBoard =
      boards.find((board) => board.is_active !== false) ?? boards[0]

    if (!selectedBoard) {
      return []
    }

    const boardId = String(selectedBoard.id)
    const scoresResponse = await apiRequest<DataEnvelope<RankingScoreResource[]>>(
      `/rankings/boards/${boardId}/scores?sort_by=points&sort_dir=desc&per_page=5`,
      { signal },
    )

    return (scoresResponse.data ?? []).map((item, index) =>
      toPublicRankingTeaser(item, index),
    )
  } catch {
    return []
  }
}
