import {
  deriveAuthCapabilitiesFromRole,
  normalizeAuthCapabilities,
  type AuthCapabilities,
} from '../types/authCapabilities'

export const AUTH_STORAGE_KEY = 'bleyd.auth-session.v1'

export type PersistedAuthSession = {
  version: 1
  role: 'player' | 'organizer' | 'admin' | 'moderator'
  userId: number | null
  displayName: string
  points: number | null
  token: string | null
  capabilities: AuthCapabilities
}

export type AuthPersistenceMode = 'session' | 'local'

function getStorage(mode: AuthPersistenceMode): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  return mode === 'local' ? window.localStorage : window.sessionStorage
}

function safeRead(storage: Storage | null) {
  if (!storage) {
    return null
  }

  try {
    return storage.getItem(AUTH_STORAGE_KEY)
  } catch {
    return null
  }
}

export function readStoredAuthSession():
  | { session: PersistedAuthSession; source: AuthPersistenceMode }
  | null {
  const localRaw = safeRead(getStorage('local'))
  const sessionRaw = safeRead(getStorage('session'))

  const candidates: Array<{ raw: string; source: AuthPersistenceMode }> = []

  if (localRaw) {
    candidates.push({ raw: localRaw, source: 'local' })
  }
  if (sessionRaw) {
    candidates.push({ raw: sessionRaw, source: 'session' })
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate.raw) as Partial<PersistedAuthSession> | null

      if (!parsed || parsed.version !== 1) {
        continue
      }

      if (
        parsed.role !== 'player' &&
        parsed.role !== 'organizer' &&
        parsed.role !== 'admin' &&
        parsed.role !== 'moderator'
      ) {
        continue
      }

      return {
        source: candidate.source,
        session: {
          version: 1,
          role: parsed.role,
          userId: typeof parsed.userId === 'number' && parsed.userId > 0 ? parsed.userId : null,
          displayName:
            typeof parsed.displayName === 'string' && parsed.displayName.trim()
              ? parsed.displayName.trim()
              : 'Bleyd User',
          points: typeof parsed.points === 'number' ? parsed.points : null,
          token: typeof parsed.token === 'string' && parsed.token.trim() ? parsed.token.trim() : null,
          capabilities: normalizeAuthCapabilities(
            typeof parsed.capabilities === 'object' && parsed.capabilities !== null
              ? (parsed.capabilities as Partial<AuthCapabilities>)
              : deriveAuthCapabilitiesFromRole(parsed.role),
            parsed.role,
          ),
        },
      }
    } catch {
      // Continue to the next candidate.
    }
  }

  return null
}

export function persistAuthSession(
  session: PersistedAuthSession,
  mode: AuthPersistenceMode,
) {
  const target = getStorage(mode)
  const other = getStorage(mode === 'local' ? 'session' : 'local')

  try {
    other?.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }

  if (!target) {
    return
  }

  try {
    target.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore privacy mode / quota failures.
  }
}

export function clearStoredAuthSession() {
  try {
    getStorage('local')?.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }

  try {
    getStorage('session')?.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

export function getStoredAccessToken(): string | null {
  return readStoredAuthSession()?.session.token ?? null
}
