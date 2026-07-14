import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'
import { fetchRankingBoards } from '../../rankings/services/rankingReadService'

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

export const adminRestrictionDurationOptions = [
  { value: '1_day', label: '1 day', description: 'Ends automatically after 24 hours.' },
  { value: '1_week', label: '1 week', description: 'Ends automatically after 7 days.' },
  { value: '1_month', label: '1 month', description: 'Ends automatically after 1 calendar month.' },
  { value: '3_months', label: '3 months', description: 'Ends automatically after 3 calendar months.' },
  { value: 'permanent', label: 'Permanent', description: 'Remains active until an admin lifts it.' },
] as const

export type AdminRestrictionDuration = (typeof adminRestrictionDurationOptions)[number]['value']

export type AdminUserRestriction = {
  id: number
  is_suspended: boolean
  suspended_at: string | null
  suspension_ends_at: string | null
  suspension_reason: string | null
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
    is_suspended?: boolean
    suspended_at?: string | null
    suspension_ends_at?: string | null
    suspension_reason?: string | null
  } | null
}

export type AdminUserItem = {
  id: number
  account_type: 'user' | 'child'
  blader_name: string | null
  email: string | null
  role: string | null
  roles: string[]
  is_suspended: boolean
  suspended_at: string | null
  suspension_ends_at: string | null
  suspension_reason: string | null
  parent: { id: number; blader_name: string | null } | null
  created_at: string | null
}

export type FetchAdminUsersParams = {
  search?: string
  role?: string
  suspended?: boolean
  sortBy?: string
  sortDir?: 'asc' | 'desc'
  perPage?: number
}

export type AdminUsersResult = {
  users: AdminUserItem[]
  total: number
}

export type OrganizerGrantItem = {
  id: number
  user_id: number
  source_request_id: number | null
  status: 'active' | 'inactive' | 'revoked'
  valid_until: string | null
  last_renewed_at: string | null
  free_tournament_creations_remaining: number
  created_at: string | null
  updated_at: string | null
  is_active_now: boolean
  id_front_image_url?: string | null
  id_back_image_url?: string | null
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

export async function fetchRequestImageBlob(imageUrl: string): Promise<Blob> {
  try {
    // The API emits absolute image URLs via route() (e.g. https://api-host/api/v1/request-images/…).
    // Fetch through apiAxios so the request uses the configured API base URL AND carries the
    // Sanctum credentials (withCredentials). Reduce the absolute URL to a path relative to that
    // base by stripping the /api/vN prefix.
    //
    // Do NOT force the frontend origin: when the API lives on a separate host (staging/prod), the
    // frontend origin has no such route and returns index.html (200 text/html), producing a broken
    // 0×0 image. Cross-origin credentialed requests to the API host are authorized just like every
    // other apiAxios call.
    let relativePath = imageUrl
    try {
      const parsed = new URL(imageUrl, window.location.origin)
      relativePath = `${parsed.pathname.replace(/^\/api\/v\d+/, '')}${parsed.search}`
    } catch {
      // Not a parseable URL — fall back to the value as given.
    }

    const response = await apiAxios.get<Blob>(relativePath, {
      responseType: 'blob',
    })
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load image.'))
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

export async function fetchOrganizerGrantAccounts(
  params?: { status?: OrganizerGrantItem['status']; activeOnly?: boolean },
) {
  try {
    const query: Record<string, unknown> = { per_page: 100 }
    if (params?.status) {
      query.status = params.status
    }
    if (params?.activeOnly) {
      query.active_only = 1
    }

    const response = await apiAxios.get<OrganizerGrantCollectionResponse>(
      '/admin/organizer-grants',
      { params: query },
    )

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load organizer grants.'))
  }
}

export async function revokeOrganizerGrant(grantId: number) {
  try {
    const response = await apiAxios.post<DataEnvelope<OrganizerGrantItem>>(
      `/admin/organizer-grants/${grantId}/revoke`,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to revoke organizer grant.'))
  }
}

export async function reactivateOrganizerGrant(grantId: number, validUntil?: string | null) {
  try {
    const response = await apiAxios.post<DataEnvelope<OrganizerGrantItem>>(
      `/admin/organizer-grants/${grantId}/reactivate`,
      validUntil ? { valid_until: validUntil } : {},
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to reactivate organizer grant.'))
  }
}

export async function adjustOrganizerGrant(
  grantId: number,
  payload: { valid_until?: string | null; free_tournament_creations_remaining?: number },
) {
  try {
    const response = await apiAxios.patch<DataEnvelope<OrganizerGrantItem>>(
      `/admin/organizer-grants/${grantId}`,
      payload,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update organizer grant.'))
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

export async function restrictAdminPlayer(
  userId: number,
  duration: AdminRestrictionDuration,
  reason?: string,
) {
  try {
    const response = await apiAxios.post<DataEnvelope<AdminUserRestriction>>(
      `/admin/users/${userId}/suspend`,
      { duration, reason: reason ?? null },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to restrict player.'))
  }
}

export async function liftAdminPlayerRestriction(userId: number) {
  try {
    const response = await apiAxios.post<DataEnvelope<AdminUserRestriction>>(
      `/admin/users/${userId}/unsuspend`,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to lift restriction.'))
  }
}

type AdminUsersCollectionResponse = {
  data: AdminUserItem[]
  meta?: {
    total?: number
  } | null
}

export async function fetchAdminUsers(params: FetchAdminUsersParams = {}): Promise<AdminUsersResult> {
  try {
    const response = await apiAxios.get<AdminUsersCollectionResponse>('/admin/users', {
      params: {
        search: params.search?.trim() || undefined,
        role: params.role || undefined,
        suspended:
          params.suspended === undefined ? undefined : params.suspended ? 1 : 0,
        sort_by: params.sortBy || undefined,
        sort_dir: params.sortDir || undefined,
        per_page: params.perPage ?? 100,
      },
    })

    const users = (response.data.data ?? []).map((user) => ({
      id: Number(user.id),
      account_type: user.account_type === 'child' ? ('child' as const) : ('user' as const),
      blader_name: user.blader_name ?? null,
      email: user.email ?? null,
      role: user.role ?? null,
      roles: Array.isArray(user.roles) ? user.roles : [],
      is_suspended: user.is_suspended === true,
      suspended_at: user.suspended_at ?? null,
      suspension_ends_at: user.suspension_ends_at ?? null,
      suspension_reason: user.suspension_reason ?? null,
      parent: user.parent ? { id: Number(user.parent.id), blader_name: user.parent.blader_name ?? null } : null,
      created_at: user.created_at ?? null,
    }))

    return {
      users,
      total: typeof response.data.meta?.total === 'number' ? response.data.meta.total : users.length,
    }
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load users.'))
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

export async function fetchAdminPlayers(boardId: number, search?: string) {
  try {
    const trimmedSearch = search?.trim()
    const response = await apiAxios.get<DataEnvelope<PlayerItem[]>>(
      `/admin/rankings/boards/${boardId}/scores`,
      {
        params: {
          sort_by: 'rank_position',
          sort_dir: 'asc',
          per_page: 100,
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
        },
      },
    )
    const players = response.data.data ?? []

    return players.map((player) => ({
      id: Number(player.id),
      user_id: typeof player.user_id === 'number' ? player.user_id : 0,
      rank_position: player.rank_position ?? null,
      points: player.points ?? null,
      wins: player.wins ?? null,
      losses: player.losses ?? null,
      matches_played: player.matches_played ?? null,
      user: player.user
        ? {
            id: typeof player.user.id === 'number' ? player.user.id : null,
            blader_name: player.user.blader_name ?? null,
            is_suspended: player.user.is_suspended === true,
            suspended_at: player.user.suspended_at ?? null,
            suspension_ends_at: player.user.suspension_ends_at ?? null,
            suspension_reason: player.user.suspension_reason ?? null,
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

// PRD-18: per-player admin activity logs (payments, battles, tournaments).
export type AdminUserPayment = {
  id: number
  type: 'credit' | 'debit'
  category: string
  amount_bz: string
  reference: string
  description: string | null
  actor_name: string | null
  actor_kind: 'child' | 'user'
  funding_account_name: string | null
  tournament: { id: number; title: string } | null
  created_at: string | null
}

export type AdminUserBattle = {
  id: number
  duel_code: string | null
  status: string | null
  duel_mode: string | null
  started_at: string | null
  ended_at: string | null
  user?: { id: number; blader_name?: string | null } | null
  challenger?: { id: number; blader_name?: string | null } | null
}

export type AdminUserTournament = {
  id: number
  tournament_id: number | null
  status: string | null
  final_rank: number | null
  wins: number | null
  losses: number | null
  tournament: { id: number; title: string; slug?: string | null; status?: string | null } | null
  created_at: string | null
}

type CollectionResponse<T> = { data: T[] }

export async function fetchAdminUserPayments(userId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserPayment>>(
      `/admin/users/${userId}/payments`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load player payments.'))
  }
}

export async function fetchAdminUserBattles(userId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserBattle>>(
      `/admin/users/${userId}/battles`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load player battles.'))
  }
}

export async function fetchAdminUserTournaments(userId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserTournament>>(
      `/admin/users/${userId}/tournaments`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load player tournaments.'))
  }
}

// PRD-33: child accounts get their own directory detail + independent activity views.
export type AdminChild = {
  id: number
  blader_name: string | null
  account_type: 'child'
  parent: { id: number; blader_name: string | null } | null
  created_at: string | null
}

export async function fetchAdminChild(childId: number): Promise<AdminChild> {
  try {
    const response = await apiAxios.get<DataEnvelope<AdminChild>>(`/admin/children/${childId}`)
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load child account.'))
  }
}

export async function fetchAdminChildPayments(childId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserPayment>>(
      `/admin/children/${childId}/payments`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load child payments.'))
  }
}

export async function fetchAdminChildBattles(childId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserBattle>>(
      `/admin/children/${childId}/battles`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load child battles.'))
  }
}

export async function fetchAdminChildTournaments(childId: number) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminUserTournament>>(
      `/admin/children/${childId}/tournaments`,
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load child tournaments.'))
  }
}

// PRD-35: admin view of a player's wallet balance (spendable + on-hold).
export type AdminUserWallet = {
  balance_bz: string
  available_bz: string
  reserved_bz: string
}

export async function fetchAdminUserWallet(userId: number): Promise<AdminUserWallet> {
  try {
    const response = await apiAxios.get<DataEnvelope<AdminUserWallet>>(`/admin/users/${userId}/wallet`)
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load player wallet balance.'))
  }
}

// PRD-30: admin manually credits/debits a player's wallet. Attribution + audit handled server-side.
export type WalletAdjustmentDirection = 'credit' | 'debit'

export async function adjustAdminUserBalance(
  userId: number,
  direction: WalletAdjustmentDirection,
  amountBz: string,
  reason: string,
): Promise<AdminUserPayment> {
  try {
    const response = await apiAxios.post<DataEnvelope<AdminUserPayment>>(
      `/admin/wallet/users/${userId}/adjust`,
      { direction, amount_bz: amountBz, reason },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to adjust the wallet balance.'))
  }
}

// PRD-09: admin parent directory (read-only; destructive ops pending backend).
export type AdminParentChild = {
  id: number
  blader_name: string | null
  graduated_at: string | null
  is_graduated: boolean
}

export type AdminParent = {
  id: number
  blader_name: string | null
  email: string | null
  roles?: string[] | null
  children_count: number
  children?: AdminParentChild[]
  id_front_image_url?: string | null
  id_back_image_url?: string | null
  created_at: string | null
}

export async function fetchAdminParents(search?: string) {
  try {
    const response = await apiAxios.get<CollectionResponse<AdminParent>>('/admin/parents', {
      params: { search: search?.trim() || undefined, per_page: 50 },
    })
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load parents.'))
  }
}

export async function fetchAdminParent(parentId: number) {
  try {
    const response = await apiAxios.get<DataEnvelope<AdminParent>>(`/admin/parents/${parentId}`)
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load parent details.'))
  }
}

// PRD-09 destructive management: remove parent (revoke parent role), remove child (hard delete),
// migrate child (admin-initiated claim-link upgrade to a standalone player account).
export async function removeAdminParent(parentId: number) {
  try {
    const response = await apiAxios.delete<DataEnvelope<AdminParent>>(`/admin/parents/${parentId}`)
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to remove parent.'))
  }
}

export async function removeAdminChild(childId: number) {
  try {
    await apiAxios.delete(`/admin/children/${childId}`)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to remove child profile.'))
  }
}

export async function migrateAdminChild(childId: number, email: string) {
  try {
    await apiAxios.post(`/admin/children/${childId}/migrate`, { email })
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to migrate child profile.'))
  }
}

export type AuditLogEntry = {
  id: number
  actor_user_id: number | null
  actor_name: string | null
  actor_role: string | null
  is_admin_action: boolean
  action: string
  subject_type: string | null
  subject_id: number | null
  metadata: Record<string, unknown> | null
  created_at: string | null
}

export type FetchAuditLogsParams = {
  scope?: 'all' | 'admin'
  action?: string
  perPage?: number
}

export async function fetchAuditLogs(
  params: FetchAuditLogsParams = {},
): Promise<AuditLogEntry[]> {
  try {
    const response = await apiAxios.get<{ data: AuditLogEntry[] }>('/admin/audit-logs', {
      params: {
        scope: params.scope && params.scope !== 'all' ? params.scope : undefined,
        action: params.action?.trim() || undefined,
        per_page: params.perPage ?? 50,
      },
    })

    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load audit logs.'))
  }
}
