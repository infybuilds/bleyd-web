import type { HomeRole } from '../types/homepage'
import { routePaths } from '../../../routes/route-paths'

export function isGuestRole(role: HomeRole): boolean {
  return role === 'guest'
}

export function isAdminRole(role: HomeRole): boolean {
  return role === 'admin'
}

export function isModeratorRole(role: HomeRole): boolean {
  return role === 'moderator'
}

export function isAdminOrModeratorRole(role: HomeRole): boolean {
  return isAdminRole(role) || isModeratorRole(role)
}

export function isDuelEligibleRole(role: HomeRole): boolean {
  return role === 'player' || role === 'organizer'
}

export function canShowNotificationsForRole(role: HomeRole): boolean {
  return !isGuestRole(role) && !isAdminRole(role)
}

export function isParentRole(role: HomeRole): boolean {
  return role === 'parent'
}

export function canShowPointsPanelForRole(role: HomeRole): boolean {
  return !isGuestRole(role) && !isAdminRole(role) && !isParentRole(role)
}

export function canBrowsePublicSiteAsSpectator(role: HomeRole): boolean {
  return isAdminRole(role) || isModeratorRole(role)
}

export function canShowDuelRestrictedHint(role: HomeRole): boolean {
  return !isGuestRole(role) && !isDuelEligibleRole(role)
}

export function resolveHomeHrefByRole(role: HomeRole): string {
  if (isGuestRole(role)) {
    return routePaths.home
  }

  if (isAdminRole(role)) {
    return routePaths.home
  }

  if (isParentRole(role)) {
    return routePaths.parentDashboard
  }

  return routePaths.dashboard
}
