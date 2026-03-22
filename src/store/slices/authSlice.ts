import { createSlice } from '@reduxjs/toolkit'
import {
  clearStoredAuthSession,
  persistAuthSession,
  readStoredAuthSession,
  type AuthPersistenceMode,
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
  isAuthenticated: boolean
  role: AuthRole
  userId: number | null
  accountUserId: number | null
  activeProfileKind: AuthProfileKind | null
  displayName: string | null
  points: number | null
  token: string | null
  persistenceMode: AuthPersistenceMode | null
  capabilities: AuthCapabilities
  profiles: AuthProfileOption[]
}

function createGuestState(): AuthState {
  return {
    isAuthenticated: false,
    role: 'guest',
    userId: null,
    accountUserId: null,
    activeProfileKind: null,
    displayName: null,
    points: null,
    token: null,
    persistenceMode: null,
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

function readPersistedAuthState(): AuthState {
  const stored = readStoredAuthSession()
  if (!stored) {
    return createGuestState()
  }

  return {
    isAuthenticated: true,
    role: stored.session.role,
    userId: stored.session.userId,
    accountUserId: stored.session.accountUserId,
    activeProfileKind: stored.session.activeProfileKind,
    displayName: stored.session.displayName,
    points: stored.session.points,
    token: stored.session.token,
    persistenceMode: stored.source,
    capabilities: stored.session.capabilities,
    profiles: normalizeProfiles(stored.session.profiles),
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

function persistState(state: AuthState) {
  if (!state.isAuthenticated || !state.token) {
    return
  }

  persistAuthSession(
    {
      version: 2,
      role: state.role === 'guest' ? 'player' : state.role,
      userId: state.userId,
      accountUserId: state.accountUserId,
      activeProfileKind: state.activeProfileKind,
      displayName: state.displayName ?? 'Bleyd User',
      points: state.points,
      token: state.token,
      capabilities: state.capabilities,
      profiles: state.profiles,
    },
    state.persistenceMode ?? 'session',
  )
}

const initialState: AuthState = readPersistedAuthState()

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

type SignInPayload = {
  accessToken: string
  account?: AuthAccountPayload
  activeProfile?: AuthProfilePayload
  profiles?: AuthProfileOption[]
  user: AuthUserPayload
  remember: boolean
}

type SyncProfilePayload = {
  account?: AuthAccountPayload
  activeProfile?: AuthProfilePayload
  profiles?: AuthProfileOption[]
  user: AuthUserPayload
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signInDemo(state) {
      state.isAuthenticated = true
      state.role = 'player'
      state.userId = null
      state.accountUserId = null
      state.activeProfileKind = 'account'
      state.displayName = 'Demo Player'
      state.points = 655
      state.token = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? 'demo-session-token'
      state.persistenceMode = 'session'
      state.capabilities = {
        ...defaultAuthCapabilities,
        can_access_member_surface: true,
        can_request_organizer: true,
      }
      state.profiles = []
      persistState(state)
    },
    signInSuccess(state, action: { payload: SignInPayload }) {
      const { accessToken, account, activeProfile, profiles, user, remember } = action.payload
      const role = normalizeRole(user.roles)
      const profileOptions = normalizeProfiles(profiles)
      const userId =
        typeof user.active_profile_id === 'number' && user.active_profile_id > 0
          ? user.active_profile_id
          : typeof user.id === 'number' && user.id > 0
            ? user.id
            : typeof activeProfile?.id === 'number' && activeProfile.id > 0
              ? activeProfile.id
              : null
      const accountUserId =
        typeof user.account_user_id === 'number' && user.account_user_id > 0
          ? user.account_user_id
          : typeof account?.id === 'number' && account.id > 0
            ? account.id
            : userId
      const capabilities = normalizeAuthCapabilities(user.capabilities)
      const displayName =
        activeProfile?.blader_name?.trim() ||
        user.blader_name?.trim() ||
        'Bleyd User'
      const persistenceMode: AuthPersistenceMode = remember ? 'local' : 'session'
      const points =
        typeof user.ranking_points === 'number' ? user.ranking_points : null

      state.isAuthenticated = true
      state.role = role
      state.userId = userId
      state.accountUserId = accountUserId
      state.activeProfileKind =
        user.active_profile_kind === 'child' || activeProfile?.kind === 'child'
          ? 'child'
          : 'account'
      state.displayName = displayName
      state.points = points
      state.token = accessToken
      state.persistenceMode = persistenceMode
      state.capabilities = capabilities
      state.profiles = profileOptions

      persistState(state)
    },
    syncProfileSuccess(state, action: { payload: SyncProfilePayload }) {
      if (!state.isAuthenticated || !state.token) {
        return
      }

      const role = normalizeRole(action.payload.user.roles)
      const userId =
        typeof action.payload.user.active_profile_id === 'number' &&
        action.payload.user.active_profile_id > 0
          ? action.payload.user.active_profile_id
          : typeof action.payload.user.id === 'number' && action.payload.user.id > 0
            ? action.payload.user.id
            : state.userId
      const capabilities = normalizeAuthCapabilities(action.payload.user.capabilities)
      const displayName =
        action.payload.activeProfile?.blader_name?.trim() ||
        action.payload.user.blader_name?.trim() ||
        state.displayName ||
        'Bleyd User'
      const points =
        typeof action.payload.user.ranking_points === 'number'
          ? action.payload.user.ranking_points
          : state.points

      state.role = role
      state.userId = userId
      state.accountUserId =
        typeof action.payload.user.account_user_id === 'number' && action.payload.user.account_user_id > 0
          ? action.payload.user.account_user_id
          : typeof action.payload.account?.id === 'number' && action.payload.account.id > 0
            ? action.payload.account.id
            : state.accountUserId
      state.activeProfileKind =
        action.payload.user.active_profile_kind === 'child' || action.payload.activeProfile?.kind === 'child'
          ? 'child'
          : 'account'
      state.displayName = displayName
      state.capabilities = capabilities
      state.points = points
      state.profiles = pickProfileOptions(action.payload.profiles, state.profiles)

      persistState(state)
    },
    selectActiveProfile(state, action: { payload: { profileId: number } }) {
      if (!state.isAuthenticated || !state.token) {
        return
      }

      const nextProfile = state.profiles.find((profile) => profile.id === action.payload.profileId)
      if (!nextProfile) {
        return
      }

      state.userId = nextProfile.id
      state.activeProfileKind = nextProfile.kind
      state.displayName = nextProfile.blader_name

      persistState(state)
    },
    signOut(state) {
      const nextState = createGuestState()
      state.isAuthenticated = nextState.isAuthenticated
      state.role = nextState.role
      state.userId = nextState.userId
      state.accountUserId = nextState.accountUserId
      state.activeProfileKind = nextState.activeProfileKind
      state.displayName = nextState.displayName
      state.points = nextState.points
      state.token = nextState.token
      state.persistenceMode = nextState.persistenceMode
      state.capabilities = nextState.capabilities
      state.profiles = nextState.profiles
      clearStoredAuthSession()
    },
  },
})

export const { signInDemo, signInSuccess, syncProfileSuccess, selectActiveProfile, signOut } = authSlice.actions
export default authSlice.reducer
