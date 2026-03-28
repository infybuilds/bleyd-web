import { createSlice } from '@reduxjs/toolkit'

import {
  clearLegacyStoredAuthSession,
  clearStoredActiveProfileId,
  persistStoredActiveProfileId,
} from '../../features/auth/utils/authSessionStorage'
import {
  defaultAuthCapabilities,
  normalizeAuthCapabilities,
  type AuthCapabilities,
} from '../../features/auth/types/authCapabilities'

export type AuthRole = 'guest' | 'player' | 'organizer' | 'admin' | 'moderator' | 'parent'
export type AuthProfileKind = 'account' | 'child'

export type AuthProfileOption = {
  id: number
  kind: AuthProfileKind
  blader_name: string
}

export type AuthState = {
  isBootstrapped: boolean
  isAuthenticated: boolean
  role: AuthRole
  userId: number | null
  accountUserId: number | null
  activeProfileKind: AuthProfileKind | null
  displayName: string | null
  points: number | null
  token: string | null
  capabilities: AuthCapabilities
  profiles: AuthProfileOption[]
}

function createGuestState(isBootstrapped = false): AuthState {
  return {
    isBootstrapped,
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

function normalizeProfiles(profiles?: Array<Partial<AuthProfileOption>>): AuthProfileOption[] {
  if (!Array.isArray(profiles)) {
    return []
  }

  return profiles.flatMap((profile) => {
    if (
      typeof profile?.id !== 'number' ||
      profile.id <= 0 ||
      (profile.kind !== 'account' && profile.kind !== 'child')
    ) {
      return []
    }

    return [{
      id: profile.id,
      kind: profile.kind,
      blader_name:
        typeof profile.blader_name === 'string' && profile.blader_name.trim()
          ? profile.blader_name.trim()
          : 'Bleyd Profile',
    }]
  })
}

function pickProfileOptions(
  incomingProfiles: Array<Partial<AuthProfileOption>> | undefined,
  fallbackProfiles: AuthProfileOption[],
): AuthProfileOption[] {
  if (!Array.isArray(incomingProfiles)) {
    return fallbackProfiles
  }

  return normalizeProfiles(incomingProfiles)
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

function buildSessionMarker(accountUserId: number | null, userId: number | null) {
  const stableId =
    typeof accountUserId === 'number' && accountUserId > 0
      ? accountUserId
      : typeof userId === 'number' && userId > 0
        ? userId
        : 0

  return `session:${stableId}`
}

type AuthAccountPayload = {
  id?: number | null
  roles?: string[]
}

type AuthProfilePayload = {
  id?: number | null
  kind?: AuthProfileKind | null
  blader_name?: string | null
}

type AuthUserPayload = {
  id?: number | null
  account_user_id?: number | null
  active_profile_id?: number | null
  active_profile_kind?: AuthProfileKind | null
  blader_name?: string | null
  roles?: string[]
  capabilities?: Partial<AuthCapabilities>
  ranking_points?: number | null
}

type AuthenticatedPayload = {
  account?: AuthAccountPayload
  activeProfile?: AuthProfilePayload
  profiles?: AuthProfileOption[]
  user: AuthUserPayload
}

function applyGuestState(state: AuthState, isBootstrapped = true) {
  const nextState = createGuestState(isBootstrapped)
  state.isBootstrapped = nextState.isBootstrapped
  state.isAuthenticated = nextState.isAuthenticated
  state.role = nextState.role
  state.userId = nextState.userId
  state.accountUserId = nextState.accountUserId
  state.activeProfileKind = nextState.activeProfileKind
  state.displayName = nextState.displayName
  state.points = nextState.points
  state.token = nextState.token
  state.capabilities = nextState.capabilities
  state.profiles = nextState.profiles
}

function applyAuthenticatedState(state: AuthState, payload: AuthenticatedPayload) {
  const role = normalizeRole(payload.user.roles)
  const profileOptions = pickProfileOptions(payload.profiles, state.profiles)
  const userId =
    typeof payload.user.active_profile_id === 'number' && payload.user.active_profile_id > 0
      ? payload.user.active_profile_id
      : typeof payload.user.id === 'number' && payload.user.id > 0
        ? payload.user.id
        : typeof payload.activeProfile?.id === 'number' && payload.activeProfile.id > 0
          ? payload.activeProfile.id
          : state.userId
  const accountUserId =
    typeof payload.user.account_user_id === 'number' && payload.user.account_user_id > 0
      ? payload.user.account_user_id
      : typeof payload.account?.id === 'number' && payload.account.id > 0
        ? payload.account.id
        : userId
  const capabilities = normalizeAuthCapabilities(payload.user.capabilities)
  const displayName =
    payload.activeProfile?.blader_name?.trim() ||
    payload.user.blader_name?.trim() ||
    state.displayName ||
    'Bleyd User'
  const points =
    typeof payload.user.ranking_points === 'number'
      ? payload.user.ranking_points
      : state.points

  state.isBootstrapped = true
  state.isAuthenticated = true
  state.role = role
  state.userId = userId
  state.accountUserId = accountUserId
  state.activeProfileKind =
    payload.user.active_profile_kind === 'child' || payload.activeProfile?.kind === 'child'
      ? 'child'
      : 'account'
  state.displayName = displayName
  state.points = points
  state.token = buildSessionMarker(accountUserId, userId)
  state.capabilities = capabilities
  state.profiles = profileOptions

  clearLegacyStoredAuthSession()
  persistStoredActiveProfileId(userId)
}

const authSlice = createSlice({
  name: 'auth',
  initialState: createGuestState(),
  reducers: {
    bootstrapStarted(state) {
      state.isBootstrapped = false
    },
    bootstrapGuest(state) {
      applyGuestState(state, true)
      clearLegacyStoredAuthSession()
      clearStoredActiveProfileId()
    },
    signInDemo(state) {
      state.isBootstrapped = true
      state.isAuthenticated = true
      state.role = 'player'
      state.userId = null
      state.accountUserId = null
      state.activeProfileKind = 'account'
      state.displayName = 'Demo Player'
      state.points = 655
      state.token = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? 'demo-session-token'
      state.capabilities = {
        ...defaultAuthCapabilities,
        can_access_member_surface: true,
        can_request_organizer: true,
      }
      state.profiles = []
      clearLegacyStoredAuthSession()
      clearStoredActiveProfileId()
    },
    signInSuccess(state, action: { payload: AuthenticatedPayload }) {
      applyAuthenticatedState(state, action.payload)
    },
    syncProfileSuccess(state, action: { payload: AuthenticatedPayload }) {
      if (!state.isAuthenticated) {
        return
      }

      applyAuthenticatedState(state, action.payload)
    },
    selectActiveProfile(state, action: { payload: { profileId: number } }) {
      if (!state.isAuthenticated) {
        return
      }

      const nextProfile = state.profiles.find((profile) => profile.id === action.payload.profileId)
      if (!nextProfile) {
        return
      }

      state.userId = nextProfile.id
      state.activeProfileKind = nextProfile.kind
      state.displayName = nextProfile.blader_name
      persistStoredActiveProfileId(nextProfile.id)
    },
    signOut(state) {
      applyGuestState(state, true)
      clearLegacyStoredAuthSession()
      clearStoredActiveProfileId()
    },
  },
})

export const {
  bootstrapStarted,
  bootstrapGuest,
  signInDemo,
  signInSuccess,
  syncProfileSuccess,
  selectActiveProfile,
  signOut,
} = authSlice.actions

export default authSlice.reducer
