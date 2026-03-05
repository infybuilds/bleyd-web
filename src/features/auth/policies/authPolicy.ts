import type { AuthState } from '../../../store/slices/authSlice'

export function canAccessAdminPanel(auth: AuthState): boolean {
  if (!auth.isAuthenticated) {
    return false
  }

  return auth.capabilities.can_access_admin_panel || auth.role === 'admin'
}

export function canAccessMemberSurface(auth: AuthState): boolean {
  if (!auth.isAuthenticated) {
    return false
  }

  return auth.capabilities.can_access_member_surface || auth.role !== 'admin'
}
