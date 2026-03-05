export type AuthCapabilities = {
  can_access_admin_panel: boolean
  can_access_member_surface: boolean
  can_create_tournament: boolean
  can_request_organizer: boolean
  has_pending_organizer_request: boolean
}

export type AuthCapabilityRole = 'guest' | 'player' | 'organizer' | 'admin' | 'moderator'

export const defaultAuthCapabilities: AuthCapabilities = {
  can_access_admin_panel: false,
  can_access_member_surface: false,
  can_create_tournament: false,
  can_request_organizer: false,
  has_pending_organizer_request: false,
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
  }
}
