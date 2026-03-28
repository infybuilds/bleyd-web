export const LEGACY_AUTH_STORAGE_KEY = 'bleyd.auth-session.v1'
export const ACTIVE_PROFILE_STORAGE_KEY = 'bleyd.active-profile.v1'

type StoredActiveProfile = {
  version: 1
  profileId: number
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  return window.localStorage
}

function getSessionStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }

  return window.sessionStorage
}

function safeRead(storage: Storage | null, key: string): string | null {
  if (!storage) {
    return null
  }

  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeWrite(storage: Storage | null, key: string, value: string) {
  if (!storage) {
    return
  }

  try {
    storage.setItem(key, value)
  } catch {
    // Ignore storage write failures.
  }
}

function safeRemove(storage: Storage | null, key: string) {
  if (!storage) {
    return
  }

  try {
    storage.removeItem(key)
  } catch {
    // Ignore storage removal failures.
  }
}

export function clearLegacyStoredAuthSession() {
  safeRemove(getLocalStorage(), LEGACY_AUTH_STORAGE_KEY)
  safeRemove(getSessionStorage(), LEGACY_AUTH_STORAGE_KEY)
}

export function clearStoredActiveProfileId() {
  safeRemove(getLocalStorage(), ACTIVE_PROFILE_STORAGE_KEY)
}

export function persistStoredActiveProfileId(profileId: number | null) {
  if (typeof profileId !== 'number' || profileId <= 0) {
    clearStoredActiveProfileId()
    return
  }

  const payload: StoredActiveProfile = {
    version: 1,
    profileId,
  }

  safeWrite(getLocalStorage(), ACTIVE_PROFILE_STORAGE_KEY, JSON.stringify(payload))
}

export function getStoredActiveProfileId(): number | null {
  const stored = safeRead(getLocalStorage(), ACTIVE_PROFILE_STORAGE_KEY)
  if (!stored) {
    return null
  }

  try {
    const parsed = JSON.parse(stored) as StoredActiveProfile | number | null

    if (typeof parsed === 'number' && parsed > 0) {
      return parsed
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.version === 1 &&
      typeof parsed.profileId === 'number' &&
      parsed.profileId > 0
    ) {
      return parsed.profileId
    }
  } catch {
    // Fall through to cleanup.
  }

  clearStoredActiveProfileId()
  return null
}
