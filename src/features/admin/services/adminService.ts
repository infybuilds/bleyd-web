import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'
import {
  fetchRankingBoards,
  fetchRankingBoardScores,
} from '../../rankings/services/rankingReadService'

export type AdminOverview = {
  users_total: number
  tournaments_total: number
  organizer_requests_pending: number
  organizer_grants_active: number
}

export type OrganizerRequestItem = {
  id: number
  requester_user_id: number
  status: 'for_verification' | 'approved' | 'declined' | 'expired' | 'cancelled'
  expires_on: string | null
  id_front_image?: string | null
  id_back_image?: string | null
  id_front_image_url?: string | null
  id_back_image_url?: string | null
  created_at: string | null
  requester_user?: {
    id: number
    blader_name?: string | null
    email?: string | null
  } | null
}

export type ParentRequestItem = {
  id: number
  requester_user_id: number
  request_type: 'parent_access' | 'additional_child_slot'
  status: 'for_verification' | 'approved' | 'declined' | 'cancelled'
  requested_additional_slots?: number | null
  id_front_image?: string | null
  id_back_image?: string | null
  id_front_image_url?: string | null
  id_back_image_url?: string | null
  reviewed_by_user_id: number | null
  reviewed_at: string | null
  created_at: string | null
  requester_user?: {
    id: number
    blader_name?: string | null
    email?: string | null
  } | null
  reviewed_by_user?: {
    id: number
    blader_name?: string | null
    email?: string | null
  } | null
}

export type IncidentReportItem = {
  id: number
  reporter_user_id: number | null
  reporter_is_anonymous: boolean
  reported_user_id: number | null
  source_type: 'battle' | 'tournament_match' | 'tournament' | 'profile' | 'other'
  source_id: number | null
  category: string
  status: 'open' | 'under_review' | 'resolved' | 'rejected' | 'closed'
  severity: 'low' | 'medium' | 'high' | 'critical'
  details: string | null
  resolved_at: string | null
  resolved_by_user_id: number | null
  reported_user_strike_count: number | null
  reporter_user?: {
    id: number
    blader_name?: string | null
  } | null
  reported_user?: {
    id: number
    blader_name?: string | null
  } | null
  resolved_by_user?: {
    id: number
    blader_name?: string | null
  } | null
  created_at: string | null
  updated_at: string | null
}

export type IncidentReportComment = {
  id: number
  report_id: number
  author_user_id: number | null
  comment: string
  is_internal: boolean
  created_at: string | null
  author_user?: {
    id: number
    blader_name?: string | null
  } | null
}

export type RankingBoardItem = {
  id: number
  name?: string | null
  is_active?: boolean
  season_key?: string | null
}

export type PlayerItem = {
  id: number
  user_id: number
  rank_position: number | null
  points: string | number | null
  wins: number | null
  losses: number | null
  matches_played: number | null
  user?: {
    id?: number | null
    blader_name?: string | null
    suspended_at?: string | null
  } | null
}

export type OrganizerGrantItem = {
  id: number
  user_id: number
  source_request_id: number | null
  status: 'active' | 'inactive' | 'revoked'
  valid_until: string | null
  last_renewed_at: string | null
  created_at: string | null
  updated_at: string | null
  is_active_now: boolean
  user?: {
    id: number
    blader_name?: string | null
    email?: string | null
    profile_image_url?: string | null
  } | null
}

type DataEnvelope<T> = {
  data: T
}

type OrganizerRequestCollectionResponse = {
  data: OrganizerRequestItem[]
}

type ParentRequestCollectionResponse = {
  data: ParentRequestItem[]
}

type IncidentReportCollectionResponse = {
  data: IncidentReportItem[]
}

type IncidentReportCommentCollectionResponse = {
  data: IncidentReportComment[]
}

type OrganizerGrantCollectionResponse = {
  data: OrganizerGrantItem[]
}

export async function fetchAdminOverview() {
  try {
    const response = await apiAxios.get<DataEnvelope<AdminOverview>>('/admin/overview')
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load admin overview.'))
  }
}

export async function fetchPendingOrganizerRequests() {
  try {
    const response = await apiAxios.get<OrganizerRequestCollectionResponse>(
      '/organizer-requests',
      {
        params: {
          status: 'for_verification',
          per_page: 25,
        },
      },
    )

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load organizer requests.'))
  }
}

export async function reviewOrganizerRequest(
  requestId: number,
  status: 'approved' | 'declined',
) {
  try {
    const response = await apiAxios.patch<DataEnvelope<OrganizerRequestItem>>(
      `/organizer-requests/${requestId}`,
      { status },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to review organizer request.'))
  }
}

export async function fetchPendingParentRequests() {
  try {
    const response = await apiAxios.get<ParentRequestCollectionResponse>(
      '/parent-requests',
      {
        params: {
          status: 'for_verification',
          per_page: 25,
        },
      },
    )

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load parent requests.'))
  }
}

export async function reviewParentRequest(
  requestId: number,
  status: 'approved' | 'declined',
) {
  try {
    const response = await apiAxios.patch<DataEnvelope<ParentRequestItem>>(
      `/parent-requests/${requestId}`,
      { status },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to review parent request.'))
  }
}

export async function fetchBattleIncidentReports(statuses?: string[]) {
  try {
    const params: Record<string, unknown> = {
      source_type: 'battle',
      per_page: 50,
    }

    // When a single specific status is requested, send it as a filter param.
    // For the default "actionable" view (open + under_review), fetch all and
    // filter client-side since the API only supports a single status value.
    if (statuses && statuses.length === 1) {
      params.status = statuses[0]
    }

    const response = await apiAxios.get<IncidentReportCollectionResponse>(
      '/incidents/reports',
      { params },
    )

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load incident reports.'))
  }
}

export async function fetchReportComments(reportId: number): Promise<IncidentReportComment[]> {
  try {
    const response = await apiAxios.get<IncidentReportCommentCollectionResponse>(
      `/incidents/reports/${reportId}/comments`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load report comments.'))
  }
}

export async function fetchOrganizerGrantAccounts() {
  try {
    const response = await apiAxios.get<OrganizerGrantCollectionResponse>(
      '/admin/organizer-grants',
      {
        params: {
          active_only: 1,
          per_page: 100,
        },
      },
    )

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load organizer grants.'))
  }
}

export async function updateAdminPlayer(scoreId: number, points: number) {
  try {
    const response = await apiAxios.patch<DataEnvelope<PlayerItem>>(
      `/admin/rankings/scores/${scoreId}`,
      { points },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update player.'))
  }
}

export async function suspendAdminPlayer(userId: number, reason?: string) {
  try {
    await apiAxios.post(`/admin/users/${userId}/suspend`, { reason: reason ?? null })
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to suspend player.'))
  }
}

export async function unsuspendAdminPlayer(userId: number) {
  try {
    await apiAxios.post(`/admin/users/${userId}/unsuspend`)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to lift suspension.'))
  }
}

export async function fetchAdminRankingBoards() {
  try {
    const boards = await fetchRankingBoards({ activeOnly: true })
    return boards.map((board) => ({
      id: Number(board.id),
      name: board.name ?? board.ruleset?.name ?? null,
      is_active: board.is_active ?? undefined,
      season_key: board.season_key ?? null,
    }))
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load ranking boards.'))
  }
}

export async function fetchAdminPlayers(boardId: number) {
  try {
    const players = await fetchRankingBoardScores({
      boardId,
      sortBy: 'rank_position',
      sortDir: 'asc',
      perPage: 100,
    })

    return players.map((player) => ({
      id: Number(player.id),
      user_id:
        typeof player.user_id === 'number'
          ? player.user_id
          : typeof player.user?.id === 'number'
            ? player.user.id
            : 0,
      rank_position: player.rank_position ?? null,
      points: player.points ?? null,
      wins: player.wins ?? null,
      losses: player.losses ?? null,
      matches_played: player.matches_played ?? null,
      user: player.user
        ? {
            id: typeof player.user.id === 'number' ? player.user.id : 0,
            blader_name: player.user.blader_name ?? null,
            suspended_at: player.user.suspended_at ?? null,
          }
        : null,
    }))
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load players.'))
  }
}


export async function resolveIncidentReport(
  reportId: number,
  payload: {
    decision: 'resolved' | 'rejected'
    decision_note: string
    severity?: 'low' | 'medium' | 'high' | 'critical'
    penalty_points?: number
    penalty_target?: 'reporter' | 'reported_player'
    reporter_penalty_points?: number
  },
) {
  try {
    const response = await apiAxios.patch<DataEnvelope<IncidentReportItem>>(
      `/incidents/reports/${reportId}/decision`,
      payload,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to decide incident report.'))
  }
}
