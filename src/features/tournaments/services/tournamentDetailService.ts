import { apiRequest } from '../../../services/http/client'
import type {
  DataEnvelope,
  TournamentActivityCategory,
  TournamentActivityLogResponse,
  TournamentJoinResponse,
  TournamentMatchResource,
  TournamentPlayerCheckInResponse,
  TournamentPlayerResource,
  TournamentResource,
  TournamentRoundResource,
  TournamentStandingsResponse,
  TournamentStartResponse,
  TournamentStationResource,
} from '../types/tournamentDetail'

type RequestContext = {
  token?: string | null
  signal?: AbortSignal
}

export async function fetchTournamentDetailBundle(idOrSlug: string, context: RequestContext) {
  const tournamentResponse = await apiRequest<DataEnvelope<TournamentResource>>(`/tournaments/${idOrSlug}`, {
    signal: context.signal,
    token: context.token,
  })
  const tournament = tournamentResponse.data
  const canAccessTournamentContent =
    tournament.visibility !== 'private' ||
    tournament.viewer_can_access_private_content === true

  if (!canAccessTournamentContent) {
    return {
      tournament,
      rounds: [],
      matches: [],
      stations: [],
      players: [],
    }
  }

  const [roundsResponse, matchesResponse, stationsResponse, playersResponse] =
    await Promise.all([
      apiRequest<DataEnvelope<TournamentRoundResource[]>>(
        `/tournaments/${idOrSlug}/rounds?per_page=100`,
        {
          signal: context.signal,
          token: context.token,
        },
      ),
      apiRequest<DataEnvelope<TournamentMatchResource[]>>(
        `/tournaments/${idOrSlug}/matches?per_page=300`,
        {
          signal: context.signal,
          token: context.token,
        },
      ),
      apiRequest<DataEnvelope<TournamentStationResource[]>>(
        `/tournaments/${idOrSlug}/stations?per_page=100`,
        {
          signal: context.signal,
          token: context.token,
        },
      ),
      apiRequest<DataEnvelope<TournamentPlayerResource[]>>(
        `/tournaments/${idOrSlug}/players?per_page=300`,
        {
          signal: context.signal,
          token: context.token,
        },
      ),
    ])

  return {
    tournament,
    rounds: roundsResponse.data ?? [],
    matches: matchesResponse.data ?? [],
    stations: stationsResponse.data ?? [],
    players: playersResponse.data ?? [],
  }
}

export async function fetchTournamentStandings(idOrSlug: string, context: RequestContext) {
  const response = await apiRequest<DataEnvelope<TournamentStandingsResponse>>(
    `/tournaments/${idOrSlug}/standings`,
    {
      signal: context.signal,
      token: context.token,
    },
  )

  return response.data
}

export async function fetchTournamentMatches(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<TournamentMatchResource[]>>(
    `/tournaments/${idOrSlug}/matches?per_page=300`,
    { token },
  )

  return response.data ?? []
}

export async function fetchTournamentPlayers(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource[]>>(
    `/tournaments/${idOrSlug}/players?per_page=300`,
    { token },
  )

  return response.data ?? []
}

export async function fetchTournamentActivityLogs(
  idOrSlug: string,
  category: TournamentActivityCategory,
  context: RequestContext,
  page = 1,
) {
  const query = new URLSearchParams({ per_page: '30', page: String(page) })
  if (category !== 'all') {
    query.set('category', category)
  }

  return apiRequest<TournamentActivityLogResponse>(
    `/tournaments/${idOrSlug}/activity-logs?${query.toString()}`,
    {
      signal: context.signal,
      token: context.token,
    },
  )
}

export async function reportTournamentMatchResult(
  idOrSlug: string,
  matchId: number,
  body: {
    result: 'p1' | 'p2'
    winner_player_id: number
    participant1_score: number
    participant2_score: number
  },
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentMatchResource>>(
    `/tournaments/${idOrSlug}/matches/${matchId}/report-result`,
    {
      method: 'POST',
      token,
      body,
    },
  )

  return response.data
}

export async function startTournament(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<TournamentStartResponse>>(
    `/tournaments/${idOrSlug}/start`,
    {
      method: 'POST',
      token,
    },
  )

  return response.data
}

export async function endTournament(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<TournamentResource>>(
    `/tournaments/${idOrSlug}/end`,
    {
      method: 'POST',
      token,
    },
  )

  return response.data
}

export async function deleteTournament(idOrSlug: string, token?: string | null) {
  await apiRequest(`/tournaments/${idOrSlug}`, {
    method: 'DELETE',
    token,
  })
}

export async function generateSwissNextRound(idOrSlug: string, token?: string | null) {
  await apiRequest(`/tournaments/${idOrSlug}/bracket/swiss/generate-next-round`, {
    method: 'POST',
    token,
  })
}

export async function updateTournamentSwissRounds(
  idOrSlug: string,
  totalRounds: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentResource>>(
    `/tournaments/${idOrSlug}/bracket/swiss/settings`,
    {
      method: 'PATCH',
      token,
      body: {
        total_rounds: totalRounds,
      },
    },
  )

  return response.data
}

export type GenerateDoubleStageFinalsResponse = {
  rounds: TournamentRoundResource[]
  meta: {
    finals_bracket_type: string
    bracket_size: number
    finalists_count: number
    rounds_created: number
    upper_rounds?: number
    lower_rounds?: number
  }
}

export async function generateDoubleStageFinals(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<GenerateDoubleStageFinalsResponse>>(
    `/tournaments/${idOrSlug}/bracket/double-stage/generate-finals`,
    {
      method: 'POST',
      token,
    },
  )

  return response.data
}

export async function assignMatchToStation(
  idOrSlug: string,
  matchId: number,
  stationId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentMatchResource>>(
    `/tournaments/${idOrSlug}/matches/${matchId}`,
    {
      method: 'PATCH',
      token,
      body: { station_id: stationId },
    },
  )

  return response.data
}

export async function createTournamentStation(
  idOrSlug: string,
  body: {
    name: string
    live_stream_url?: string | null
    description?: string | null
    is_active?: boolean
  },
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentStationResource>>(
    `/tournaments/${idOrSlug}/stations`,
    {
      method: 'POST',
      token,
      body,
    },
  )

  return response.data
}

export async function updateTournamentStation(
  idOrSlug: string,
  stationId: number,
  body: {
    name: string
    live_stream_url?: string | null
    description?: string | null
    is_active?: boolean
  },
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentStationResource>>(
    `/tournaments/${idOrSlug}/stations/${stationId}`,
    {
      method: 'PATCH',
      token,
      body,
    },
  )

  return response.data
}

export async function deleteTournamentStation(
  idOrSlug: string,
  stationId: number,
  token?: string | null,
) {
  await apiRequest(`/tournaments/${idOrSlug}/stations/${stationId}`, {
    method: 'DELETE',
    token,
  })
}

export async function randomizeTournamentSeeds(idOrSlug: string, token?: string | null) {
  await apiRequest(`/tournaments/${idOrSlug}/players/reassign-seeds`, {
    method: 'POST',
    token,
    body: { randomize: true },
  })
}

export async function registerTournament(idOrSlug: string, token?: string | null) {
  const response = await apiRequest<DataEnvelope<TournamentJoinResponse>>(
    `/tournaments/${idOrSlug}/players`,
    {
      method: 'POST',
      token,
      body: {},
    },
  )

  return response.data
}

export async function addGuestTournamentPlayer(
  idOrSlug: string,
  body: { blader_name: string; category_id?: number | null },
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/guest-players`,
    {
      method: 'POST',
      token,
      body,
    },
  )

  return response.data
}

// PRD-11-B: invited user accepts an organizer-created invite (charges their own wallet).
export async function acceptTournamentInvite(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/accept`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}

export async function checkInTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerCheckInResponse>>(
    `/tournaments/${idOrSlug}/players/${playerId}/check-in`,
    {
      method: 'POST',
      token,
      body: {},
    },
  )

  return response.data
}

export async function confirmTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  body: {
    status?: 'active'
    check_in?: boolean
  },
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}`,
    {
      method: 'PATCH',
      token,
      body,
    },
  )

  return response.data
}

export async function deleteTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  await apiRequest(`/tournaments/${idOrSlug}/players/${playerId}`, {
    method: 'DELETE',
    token,
  })
}

// PRD-28: a player requests to withdraw (organizer must approve) instead of instant removal.
export async function requestTournamentWithdrawal(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/withdrawal-request`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}

export async function cancelTournamentWithdrawalRequest(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/withdrawal-request`,
    { method: 'DELETE', token },
  )

  return response.data
}

export async function approveTournamentWithdrawal(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  await apiRequest(`/tournaments/${idOrSlug}/players/${playerId}/withdrawal-request/approve`, {
    method: 'POST',
    token,
    body: {},
  })
}

export async function declineTournamentWithdrawal(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/withdrawal-request/decline`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}

// PRD-34: organizer refunds a blader's fee while keeping them registered.
export async function refundTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/refund`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}

// PRD-17: organizer approves (charging the fee) or declines a pending join request.
export async function approveTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/approve`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}

export async function declineTournamentPlayer(
  idOrSlug: string,
  playerId: number,
  token?: string | null,
) {
  const response = await apiRequest<DataEnvelope<TournamentPlayerResource>>(
    `/tournaments/${idOrSlug}/players/${playerId}/decline`,
    { method: 'POST', token, body: {} },
  )

  return response.data
}
