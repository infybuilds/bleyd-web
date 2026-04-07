import { useEffect, useState } from 'react'

import {
  fetchAuthSummary,
  type AuthProfileSummary,
  type AuthSessionResponse,
} from '../../auth/services/authService'
import {
  defaultAuthCapabilities,
  normalizeAuthCapabilities,
} from '../../auth/types/authCapabilities'
import { useAppSelector } from '../../../store/hooks'
import type {
  AuthProfileKind,
  AuthProfileOption,
  AuthRole,
  AuthState,
} from '../../../store/slices/authSlice'

function createGuestAuthState(): AuthState {
  return {
    isBootstrapped: true,
    isAuthenticated: false,
    role: 'guest',
    userId: null,
    accountUserId: null,
    activeProfileKind: null,
    displayName: null,
    points: null,
    token: null,
    capabilities: { ...defaultAuthCapabilities },
    profiles: [],
  }
}

function normalizeRole(roles?: string[]): Exclude<AuthRole, 'guest'> {
  const candidates = Array.isArray(roles) ? roles.map((role) => String(role).toLowerCase()) : []

  if (candidates.includes('admin')) return 'admin'
  if (candidates.includes('moderator')) return 'moderator'
  if (candidates.includes('organizer')) return 'organizer'
  if (candidates.includes('player')) return 'player'
  if (candidates.includes('parent')) return 'parent'

  return 'player'
}

function normalizeProfiles(
  profiles: AuthProfileSummary[] | undefined,
  activeProfile: AuthProfileSummary | null,
): AuthProfileOption[] {
  const source = Array.isArray(profiles) && profiles.length > 0
    ? profiles
    : activeProfile
      ? [activeProfile]
      : []

  return source.flatMap((profile) => {
    if (
      typeof profile?.id !== 'number'
      || profile.id <= 0
      || (profile.kind !== 'account' && profile.kind !== 'child')
    ) {
      return []
    }

    return [{
      id: profile.id,
      kind: profile.kind,
      blader_name: profile.blader_name?.trim() || 'Bleyd Profile',
    }]
  })
}

function normalizePoints(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)

    return Number.isFinite(parsed) ? parsed : null
  }

  return null
}

function toAuthState(session: AuthSessionResponse): AuthState {
  if (!session.authenticated || !session.account || !session.active_profile || !session.user) {
    return createGuestAuthState()
  }

  const role = normalizeRole(session.user.roles)
  const activeProfileKind: AuthProfileKind =
    session.user.active_profile_kind === 'child' || session.active_profile.kind === 'child'
      ? 'child'
      : 'account'
  const userId =
    typeof session.user.active_profile_id === 'number' && session.user.active_profile_id > 0
      ? session.user.active_profile_id
      : session.active_profile.id
  const accountUserId =
    typeof session.user.account_user_id === 'number' && session.user.account_user_id > 0
      ? session.user.account_user_id
      : session.account.id

  return {
    isBootstrapped: true,
    isAuthenticated: true,
    role,
    userId,
    accountUserId,
    activeProfileKind,
    displayName: session.active_profile.blader_name?.trim() || session.user.blader_name?.trim() || 'Bleyd User',
    points: normalizePoints(session.user.ranking_points),
    token: null,
    capabilities: normalizeAuthCapabilities(session.user.capabilities, role),
    profiles: normalizeProfiles(session.profiles, session.active_profile),
  }
}

type PublicAuthSummaryResult = {
  authSession: AuthState
  allowProfileSwitching: boolean
}

export function usePublicAuthSummary(): PublicAuthSummaryResult {
  const storedAuthSession = useAppSelector((state) => state.auth)
  const [publicAuthSession, setPublicAuthSession] = useState<AuthState | null>(null)

  useEffect(() => {
    if (storedAuthSession.isBootstrapped) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    let isActive = true

    void fetchAuthSummary(signal)
      .then((session) => {
        if (!isActive) {
          return
        }

        setPublicAuthSession(toAuthState(session))
      })
      .catch(() => {
        if (!isActive) {
          return
        }

        setPublicAuthSession(createGuestAuthState())
      })

    return () => {
      isActive = false
      controller.abort()
    }
  }, [storedAuthSession.isBootstrapped])

  if (storedAuthSession.isBootstrapped) {
    return {
      authSession: storedAuthSession,
      allowProfileSwitching: true,
    }
  }

  return {
    authSession: publicAuthSession ?? createGuestAuthState(),
    allowProfileSwitching: false,
  }
}
