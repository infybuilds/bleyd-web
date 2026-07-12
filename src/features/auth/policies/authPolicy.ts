import type { AuthState } from '../../../store/slices/authSlice'

export function canAccessAdminPanel(auth: AuthState): boolean {
  return auth.isAuthenticated && auth.capabilities.can_access_admin_panel === true
}

export function canAccessMemberSurface(auth: AuthState): boolean {
  return auth.isAuthenticated && auth.capabilities.can_access_member_surface === true
}

export function canAccessDuelHistory(auth: AuthState): boolean {
  return canAccessMemberSurface(auth) && auth.role !== 'moderator'
}

export function isChildProfileActive(auth: AuthState): boolean {
  return auth.isAuthenticated && auth.activeProfileKind === 'child'
}

export function getAccountOwnerUserId(
  auth: AuthState,
  options?: { requireAccountProfile?: boolean },
): number | null {
  if (!auth.isAuthenticated) {
    return null
  }

  if (options?.requireAccountProfile && isChildProfileActive(auth)) {
    return null
  }

  return auth.accountUserId
}

export function canCreateTournament(auth: AuthState): boolean {
  return auth.isAuthenticated && auth.capabilities.can_create_tournament === true && !isChildProfileActive(auth)
}

export function canAccessParentDashboard(auth: AuthState): boolean {
  if (!auth.isAuthenticated) {
    return false
  }

  return auth.capabilities.can_view_children === true && !isChildProfileActive(auth)
}

export function canReviewParentRequests(auth: AuthState): boolean {
  if (!auth.isAuthenticated) {
    return false
  }

  return auth.capabilities.can_review_parent_requests === true && !isChildProfileActive(auth)
}

// PRD-36: admins + moderators may supervise (view + manage) any tournament. This does NOT grant
// the money-moving owner-only actions (refund, paid-player removal, withdrawal approve/decline).
export function canSuperviseTournaments(auth: AuthState): boolean {
  if (!auth.isAuthenticated) {
    return false
  }

  return auth.capabilities.can_supervise_tournaments === true && !isChildProfileActive(auth)
}
