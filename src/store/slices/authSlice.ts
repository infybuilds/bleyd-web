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

export type AuthRole = 'guest' | 'player' | 'organizer' | 'admin' | 'moderator'

export type AuthState = {
  isAuthenticated: boolean
  role: AuthRole
  userId: number | null
  displayName: string | null
  points: number | null
  token: string | null
  persistenceMode: AuthPersistenceMode | null
  capabilities: AuthCapabilities
}

function createGuestState(): AuthState {
  return {
    isAuthenticated: false,
    role: 'guest',
    userId: null,
    displayName: null,
    points: null,
    token: null,
    persistenceMode: null,
    capabilities: { ...defaultAuthCapabilities },
  }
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
    displayName: stored.session.displayName,
    points: stored.session.points,
    token: stored.session.token,
    persistenceMode: stored.source,
    capabilities: stored.session.capabilities,
  }
}

function normalizeRole(roles?: string[]): Exclude<AuthRole, 'guest'> {
  const candidates = Array.isArray(roles) ? roles.map((role) => String(role).toLowerCase()) : []

  if (candidates.includes('admin')) return 'admin'
  if (candidates.includes('moderator')) return 'moderator'
  if (candidates.includes('organizer')) return 'organizer'
  return 'player'
}

const initialState: AuthState = readPersistedAuthState()

type SignInPayload = {
  accessToken: string
  user: {
    id?: number | null
    name?: string | null
    username?: string | null
    roles?: string[]
    capabilities?: Partial<AuthCapabilities>
    ranking_points?: number | null
  }
  remember: boolean
}

type SyncProfilePayload = {
  user: {
    id?: number | null
    name?: string | null
    username?: string | null
    roles?: string[]
    capabilities?: Partial<AuthCapabilities>
    ranking_points?: number | null
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signInDemo(state) {
      state.isAuthenticated = true
      state.role = 'player'
      state.userId = null
      state.displayName = 'Demo Player'
      state.points = 655
      state.token = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? 'demo-session-token'
      state.persistenceMode = 'session'
      state.capabilities = {
        ...defaultAuthCapabilities,
        can_access_member_surface: true,
        can_request_organizer: true,
      }
      persistAuthSession(
        {
          version: 1,
          role: 'player',
          userId: null,
          displayName: 'Demo Player',
          points: 655,
          token: state.token,
          capabilities: state.capabilities,
        },
        'session',
      )
    },
    signInSuccess(state, action: { payload: SignInPayload }) {
      const { accessToken, user, remember } = action.payload
      const role = normalizeRole(user.roles)
      const userId = typeof user.id === 'number' && user.id > 0 ? user.id : null
      const capabilities = normalizeAuthCapabilities(user.capabilities)
      const displayName = (user.username || user.name || 'Bleyd User')?.trim?.() || 'Bleyd User'
      const persistenceMode: AuthPersistenceMode = remember ? 'local' : 'session'

      const points =
        typeof user.ranking_points === 'number' ? user.ranking_points : null

      state.isAuthenticated = true
      state.role = role
      state.userId = userId
      state.displayName = displayName
      state.points = points
      state.token = accessToken
      state.persistenceMode = persistenceMode
      state.capabilities = capabilities

      persistAuthSession(
        {
          version: 1,
          role,
          userId,
          displayName,
          points,
          token: accessToken,
          capabilities,
        },
        persistenceMode,
      )
    },
    syncProfileSuccess(state, action: { payload: SyncProfilePayload }) {
      if (!state.isAuthenticated || !state.token) {
        return
      }

      const role = normalizeRole(action.payload.user.roles)
      const userId =
        typeof action.payload.user.id === 'number' && action.payload.user.id > 0
          ? action.payload.user.id
          : state.userId
      const capabilities = normalizeAuthCapabilities(action.payload.user.capabilities)
      const displayName =
        (action.payload.user.username || action.payload.user.name || state.displayName || 'Bleyd User')
          ?.trim?.() || 'Bleyd User'

      const points =
        typeof action.payload.user.ranking_points === 'number'
          ? action.payload.user.ranking_points
          : state.points

      state.role = role
      state.userId = userId
      state.displayName = displayName
      state.capabilities = capabilities
      state.points = points

      persistAuthSession(
        {
          version: 1,
          role,
          userId,
          displayName,
          points,
          token: state.token,
          capabilities,
        },
        state.persistenceMode ?? 'session',
      )
    },
    signOut(state) {
      const nextState = createGuestState()
      state.isAuthenticated = nextState.isAuthenticated
      state.role = nextState.role
      state.userId = nextState.userId
      state.displayName = nextState.displayName
      state.points = nextState.points
      state.token = nextState.token
      state.persistenceMode = nextState.persistenceMode
      state.capabilities = nextState.capabilities
      clearStoredAuthSession()
    },
  },
})

export const { signInDemo, signInSuccess, syncProfileSuccess, signOut } = authSlice.actions
export default authSlice.reducer
