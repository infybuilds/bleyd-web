import { createSlice } from '@reduxjs/toolkit'
import {
  clearStoredAuthSession,
  persistAuthSession,
  readStoredAuthSession,
  type AuthPersistenceMode,
} from '../../features/auth/utils/authSessionStorage'

export type AuthRole = 'guest' | 'player' | 'organizer' | 'admin' | 'moderator'

export type AuthState = {
  isAuthenticated: boolean
  role: AuthRole
  displayName: string | null
  points: number | null
  token: string | null
  persistenceMode: AuthPersistenceMode | null
}

function createGuestState(): AuthState {
  return {
    isAuthenticated: false,
    role: 'guest',
    displayName: null,
    points: null,
    token: null,
    persistenceMode: null,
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
    displayName: stored.session.displayName,
    points: stored.session.points,
    token: stored.session.token,
    persistenceMode: stored.source,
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
    name?: string | null
    username?: string | null
    roles?: string[]
  }
  remember: boolean
}

type SyncProfilePayload = {
  user: {
    name?: string | null
    username?: string | null
    roles?: string[]
  }
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signInDemo(state) {
      state.isAuthenticated = true
      state.role = 'player'
      state.displayName = 'Demo Player'
      state.points = 655
      state.token = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? 'demo-session-token'
      state.persistenceMode = 'session'
      persistAuthSession(
        {
          version: 1,
          role: 'player',
          displayName: 'Demo Player',
          points: 655,
          token: state.token,
        },
        'session',
      )
    },
    signInSuccess(state, action: { payload: SignInPayload }) {
      const { accessToken, user, remember } = action.payload
      const role = normalizeRole(user.roles)
      const displayName = (user.username || user.name || 'Bleyd User')?.trim?.() || 'Bleyd User'
      const persistenceMode: AuthPersistenceMode = remember ? 'local' : 'session'

      state.isAuthenticated = true
      state.role = role
      state.displayName = displayName
      state.points = null
      state.token = accessToken
      state.persistenceMode = persistenceMode

      persistAuthSession(
        {
          version: 1,
          role,
          displayName,
          points: null,
          token: accessToken,
        },
        persistenceMode,
      )
    },
    syncProfileSuccess(state, action: { payload: SyncProfilePayload }) {
      if (!state.isAuthenticated || !state.token) {
        return
      }

      const role = normalizeRole(action.payload.user.roles)
      const displayName =
        (action.payload.user.username || action.payload.user.name || state.displayName || 'Bleyd User')
          ?.trim?.() || 'Bleyd User'

      state.role = role
      state.displayName = displayName

      persistAuthSession(
        {
          version: 1,
          role,
          displayName,
          points: state.points,
          token: state.token,
        },
        state.persistenceMode ?? 'session',
      )
    },
    signOut(state) {
      const nextState = createGuestState()
      state.isAuthenticated = nextState.isAuthenticated
      state.role = nextState.role
      state.displayName = nextState.displayName
      state.points = nextState.points
      state.token = nextState.token
      state.persistenceMode = nextState.persistenceMode
      clearStoredAuthSession()
    },
  },
})

export const { signInDemo, signInSuccess, syncProfileSuccess, signOut } = authSlice.actions
export default authSlice.reducer
