import {
  deriveAuthCapabilitiesFromRole,
  normalizeAuthCapabilities,
  type AuthCapabilities,
} from '../types/authCapabilities'

export const AUTH_STORAGE_KEY = 'bleyd.auth-session.v1'

export type PersistedAuthProfileSummary = {
  id: number
  kind: 'account' | 'child'
  blader_name: string
}

export type PersistedAuthSession = {
  version: 2
  role: 'player' | 'organizer' | 'admin' | 'moderator' | 'parent'
  userId: number | null
  accountUserId: number | null
  activeProfileKind: 'account' | 'child' | null
  displayName: string
  points: number | null
  token: string | null
  capabilities: AuthCapabilities
  profiles: PersistedAuthProfileSummary[]
}

export type AuthPersistenceMode = 'session' | 'local'
type ParsedPersistedAuthSession = Partial<Omit<PersistedAuthSession, 'version'> & { version: 1 | 2 }>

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
      const parsed = JSON.parse(candidate.raw) as ParsedPersistedAuthSession | null

      if (!parsed || (parsed.version !== 1 && parsed.version !== 2)) {
        continue
      }

      if (
        parsed.role !== 'player' &&
        parsed.role !== 'organizer' &&
        parsed.role !== 'admin' &&
        parsed.role !== 'moderator' &&
        parsed.role !== 'parent'
      ) {
        continue
      }

      return {
        source: candidate.source,
        session: {
          version: 2,
          role: parsed.role,
          userId: typeof parsed.userId === 'number' && parsed.userId > 0 ? parsed.userId : null,
          accountUserId:
            typeof parsed.accountUserId === 'number' && parsed.accountUserId > 0
              ? parsed.accountUserId
              : typeof parsed.userId === 'number' && parsed.userId > 0
                ? parsed.userId
                : null,
          activeProfileKind:
            parsed.activeProfileKind === 'child' || parsed.activeProfileKind === 'account'
              ? parsed.activeProfileKind
              : 'account',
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
          profiles: Array.isArray(parsed.profiles)
            ? parsed.profiles.flatMap((entry) => {
                if (!entry || typeof entry !== 'object') {
                  return []
                }

                const profile = entry as Partial<PersistedAuthProfileSummary>
                if (
                  typeof profile.id !== 'number' ||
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
            : [],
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

export function getStoredActiveProfileId(): number | null {
  return readStoredAuthSession()?.session.userId ?? null
}
