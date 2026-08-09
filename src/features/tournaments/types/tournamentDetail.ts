export type DetailTab =
  | 'overview'
  | 'bracket'
  | 'standings'
  | 'stations'
  | 'players'
  | 'logs'
  | 'confirmations'

export type DataEnvelope<T> = {
  data: T
}

export type TournamentSwissSettingsResource = {
  total_rounds?: number | null
  initial_total_rounds?: number | null
  minimum_total_rounds?: number | null
  maximum_total_rounds?: number | null
  locked_minimum_total_rounds?: number | null
}

export type TournamentDoubleStageSettingsResource = {
  group_stage_format?: {
    id?: number | null
    name?: string | null
  } | null
}

export type TournamentResource = {
  id: number | string
  organizer_user_id?: number | null
  winner_player_id?: number | null
  slug?: string | null
  title?: string | null
  summary?: string | null
  description?: string | null
  banner_path?: string | null
  banner_url?: string | null
  status?: string | null
  visibility?: 'public' | 'private' | null
  starts_at?: string | null
  ends_at?: string | null
  players_count?: number | null
  max_players?: number | null
  auto_assign_stations?: boolean | null
  organizer_user?: {
    id?: number | null
    blader_name?: string | null
    first_name?: string | null
    last_name?: string | null
  } | null
  category?: {
    id?: number | null
    name?: string | null
    status?: string | null
  } | null
  city?: {
    name?: string | null
  } | null
  format?: {
    id?: number | null
    name?: string | null
  } | null
  type?: {
    id?: number | null
    name?: string | null
  } | null
  registration?: {
    registration_type?: string | null
    fee_type?: string | null
    fee_amount?: number | string | null
    require_payment?: boolean
    require_approval?: boolean
    require_check_in?: boolean
    check_in_admin_only?: boolean
    check_in_duration?: number | null
    is_tentative?: boolean
  } | null
  swiss_settings?: TournamentSwissSettingsResource | null
  double_stage_settings?: TournamentDoubleStageSettingsResource | null
  viewer_player?: {
    id?: number | null
    status?: string | null
    checked_in_at?: string | null
    withdrawal_status?: 'none' | 'requested' | 'approved' | 'declined' | null
  } | null
  viewer_can_open?: boolean | null
  viewer_can_access_private_content?: boolean | null
  viewer_can_delete?: boolean | null
  viewer_requires_check_in?: boolean | null
  viewer_waiting_for_admin_check_in?: boolean | null
}

export type TournamentRoundResource = {
  id: number
  round_number: number
  group_name?: string | null
  bracket?: 'upper' | 'lower' | null
  bracket_type?: string | null
  group_number?: number | null
  matches_count?: number | null
}

export type TournamentMatchParticipant = {
  id: number
  user_id?: number | null
  status?: string | null
  blader_name?: string | null
  display_name?: string | null
  participant_type?: 'registered' | 'guest'
  is_guest?: boolean
}

export type TournamentMatchResource = {
  id: number
  round_id?: number | null
  station_id?: number | null
  participant1_id?: number | null
  participant2_id?: number | null
  winner_player_id?: number | null
  result?: 'p1' | 'p2' | 'draw' | 'bye' | null
  participant1_score?: number | null
  participant2_score?: number | null
  next_match_id?: number | null
  loser_next_match_id?: number | null
  match_number?: number | null
  placement_match_for?: number | null
  is_bye?: boolean
  status?: 'pending' | 'ongoing' | 'completed' | null
  scheduled_at?: string | null
  finished_at?: string | null
  round?: {
    id: number
    round_number?: number | null
    bracket?: 'upper' | 'lower' | null
    bracket_type?: string | null
    group_number?: number | null
  } | null
  station?: {
    id: number
    name?: string | null
    is_active?: boolean
  } | null
  participant1?: TournamentMatchParticipant | null
  participant2?: TournamentMatchParticipant | null
  winner_player?: TournamentMatchParticipant | null
}

export type MatchReportResult = 'p1' | 'p2' | 'draw' | 'bye'
export type MatchModalTab = 'details' | 'report'

export type EliminationPodiumEntry = {
  rank: 1 | 2 | 3
  playerId: number | null
}

export type TournamentStationResource = {
  id: number
  tournament_id?: number | null
  name?: string | null
  live_stream_url?: string | null
  description?: string | null
  is_active?: boolean
  created_at?: string | null
  updated_at?: string | null
}

export type TournamentActivityCategory =
  | 'all'
  | 'tournament'
  | 'registration'
  | 'fee'
  | 'bracket'
  | 'match'
  | 'station'

export type TournamentActivityLogResource = {
  id: number
  category: Exclude<TournamentActivityCategory, 'all'>
  action: string
  description: string
  actor: {
    id?: number | null
    name: string
    role?: string | null
  }
  metadata?: Record<string, unknown> | null
  created_at?: string | null
}

export type TournamentActivityLogResponse = {
  data: TournamentActivityLogResource[]
  meta?: {
    current_page?: number
    last_page?: number
    total?: number
  }
}

export type TournamentPlayerResource = {
  id: number
  user_id?: number | null
  participant_type?: 'registered' | 'guest'
  is_guest?: boolean
  display_name?: string | null
  guest_blader_name?: string | null
  seed?: number | null
  status?: string | null
  wins?: number | null
  losses?: number | null
  draws?: number | null
  score?: number | string | null
  group_number?: number | null
  final_rank?: number | null
  checked_in_at?: string | null
  withdrawal_status?: 'none' | 'requested' | 'approved' | 'declined' | null
  withdrawal_requested_at?: string | null
  withdrawal_reason?: string | null
  withdrawal_reviewed_at?: string | null
  paid_registration?: boolean | null
  is_registration_refunded?: boolean | null
  payment_proof_path?: string | null
  payment_proof_url?: string | null
  user?: {
    id: number
    blader_name?: string | null
  } | null
}

export type TournamentStandingsTable = {
  mode?: string | null
  columns?: string[]
  scoring?: Record<string, unknown>
  ranking_mode?: string | null
  standings?: Array<Record<string, unknown>>
}

export type TournamentStandingsGroup = TournamentStandingsTable & {
  group_number: number
}

export type TournamentStandingsResponse = TournamentStandingsTable & {
  tournament_id: number
  group_stage?: {
    mode?: string | null
    groups?: TournamentStandingsGroup[]
  } | null
  finals?: TournamentStandingsTable | null
}

export type TournamentStartResponse = {
  tournament?: TournamentResource
  rounds?: TournamentRoundResource[]
  matches?: TournamentMatchResource[]
  meta?: Record<string, unknown>
}

export type TournamentJoinResponse = {
  id: number
  status?: string | null
}

export type TournamentPlayerCheckInResponse = {
  id: number
  status?: string | null
  checked_in_at?: string | null
}

export type TournamentEliminationStandingsRow = {
  id: number
  rank: number | null
  name: string
  record: string
  wins: number
  losses: number
  draws: number
  scoreLabel: number | string | null
  scoreValue: number | null
  status: string
  seed: number | null
  checkedInAt: string | null
}

export type TournamentDoubleEliminationLanes = {
  winners: TournamentRoundResource[]
  losers: TournamentRoundResource[]
  finals: TournamentRoundResource[]
}

export type TournamentDetailTabOption = {
  id: DetailTab
  label: string
  isRestricted?: boolean
}
