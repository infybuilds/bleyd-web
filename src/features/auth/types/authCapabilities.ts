export type AuthCapabilities = {
  can_access_admin_panel: boolean
  can_access_member_surface: boolean
  can_create_tournament: boolean
  can_request_organizer: boolean
  has_pending_organizer_request: boolean
  pending_organizer_request_id: number | null
  free_tournament_creations_remaining: number
  tournament_creation_fee_bz: number
  can_request_parent: boolean
  has_pending_parent_request: boolean
  pending_parent_request_id: number | null
  can_request_additional_child_slot: boolean
  has_pending_additional_child_slot_request: boolean
  pending_additional_child_slot_request_id: number | null
  child_profile_slot_limit: number
  can_review_parent_requests: boolean
  can_supervise_tournaments: boolean
  is_parent: boolean
  can_view_children: boolean
}

export type AuthCapabilityRole = 'guest' | 'player' | 'organizer' | 'admin' | 'moderator' | 'parent'

export const defaultAuthCapabilities: AuthCapabilities = {
  can_access_admin_panel: false,
  can_access_member_surface: false,
  can_create_tournament: false,
  can_request_organizer: false,
  has_pending_organizer_request: false,
  pending_organizer_request_id: null,
  free_tournament_creations_remaining: 0,
  tournament_creation_fee_bz: 25,
  can_request_parent: false,
  has_pending_parent_request: false,
  pending_parent_request_id: null,
  can_request_additional_child_slot: false,
  has_pending_additional_child_slot_request: false,
  pending_additional_child_slot_request_id: null,
  child_profile_slot_limit: 0,
  can_review_parent_requests: false,
  can_supervise_tournaments: false,
  is_parent: false,
  can_view_children: false,
}

export function deriveAuthCapabilitiesFromRole(role: AuthCapabilityRole): AuthCapabilities {
  const isAdmin = role === 'admin'
  const isGuest = role === 'guest'

  return {
    can_access_admin_panel: isAdmin,
    can_access_member_surface: !isGuest && !isAdmin,
    can_create_tournament: false,
    can_request_organizer: role === 'player',
    has_pending_organizer_request: false,
    pending_organizer_request_id: null,
    free_tournament_creations_remaining: 0,
    tournament_creation_fee_bz: 25,
    can_request_parent: role === 'player' || role === 'organizer',
    has_pending_parent_request: false,
    pending_parent_request_id: null,
    can_request_additional_child_slot: false,
    has_pending_additional_child_slot_request: false,
    pending_additional_child_slot_request_id: null,
    child_profile_slot_limit: role === 'parent' ? 1 : 0,
    can_review_parent_requests: role === 'admin' || role === 'moderator',
    can_supervise_tournaments: role === 'admin' || role === 'moderator',
    is_parent: role === 'parent',
    can_view_children: role === 'parent',
  }
}

export function normalizeAuthCapabilities(
  raw: Partial<AuthCapabilities> | null | undefined,
  fallbackRole?: AuthCapabilityRole,
): AuthCapabilities {
  const fallback = fallbackRole
    ? deriveAuthCapabilitiesFromRole(fallbackRole)
    : defaultAuthCapabilities

  if (!raw) {
    return { ...fallback }
  }

  return {
    can_access_admin_panel:
      raw.can_access_admin_panel === true || fallback.can_access_admin_panel,
    can_access_member_surface:
      raw.can_access_member_surface === true || fallback.can_access_member_surface,
    can_create_tournament: raw.can_create_tournament === true,
    can_request_organizer:
      raw.can_request_organizer === true || fallback.can_request_organizer,
    has_pending_organizer_request: raw.has_pending_organizer_request === true,
    pending_organizer_request_id:
      typeof raw.pending_organizer_request_id === 'number' ? raw.pending_organizer_request_id : null,
    free_tournament_creations_remaining:
      typeof raw.free_tournament_creations_remaining === 'number'
        ? raw.free_tournament_creations_remaining
        : fallback.free_tournament_creations_remaining,
    tournament_creation_fee_bz:
      typeof raw.tournament_creation_fee_bz === 'number'
        ? raw.tournament_creation_fee_bz
        : fallback.tournament_creation_fee_bz,
    can_request_parent:
      raw.can_request_parent === true || fallback.can_request_parent,
    has_pending_parent_request: raw.has_pending_parent_request === true,
    pending_parent_request_id:
      typeof raw.pending_parent_request_id === 'number' ? raw.pending_parent_request_id : null,
    can_request_additional_child_slot:
      raw.can_request_additional_child_slot === true || fallback.can_request_additional_child_slot,
    has_pending_additional_child_slot_request:
      raw.has_pending_additional_child_slot_request === true,
    pending_additional_child_slot_request_id:
      typeof raw.pending_additional_child_slot_request_id === 'number'
        ? raw.pending_additional_child_slot_request_id
        : null,
    child_profile_slot_limit:
      typeof raw.child_profile_slot_limit === 'number'
        ? raw.child_profile_slot_limit
        : fallback.child_profile_slot_limit,
    can_review_parent_requests:
      raw.can_review_parent_requests === true || fallback.can_review_parent_requests,
    can_supervise_tournaments:
      raw.can_supervise_tournaments === true || fallback.can_supervise_tournaments,
    is_parent: raw.is_parent === true,
    can_view_children: raw.can_view_children === true,
  }
}
