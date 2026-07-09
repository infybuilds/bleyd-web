import type { AdminUserItem, AdminUserRestriction, PlayerItem } from '../services/adminService'

export function isPlayerRestricted(player: PlayerItem): boolean {
  return player.user?.is_suspended === true
}

export function applyRestrictionToUser(
  user: AdminUserItem,
  restriction: AdminUserRestriction,
): AdminUserItem {
  return {
    ...user,
    is_suspended: restriction.is_suspended,
    suspended_at: restriction.suspended_at,
    suspension_ends_at: restriction.suspension_ends_at,
    suspension_reason: restriction.suspension_reason,
  }
}

export function applyRestrictionToPlayer(
  player: PlayerItem,
  restriction: AdminUserRestriction,
): PlayerItem {
  return {
    ...player,
    user: {
      ...player.user,
      id: player.user?.id ?? player.user_id,
      is_suspended: restriction.is_suspended,
      suspended_at: restriction.suspended_at,
      suspension_ends_at: restriction.suspension_ends_at,
      suspension_reason: restriction.suspension_reason,
    },
  }
}
