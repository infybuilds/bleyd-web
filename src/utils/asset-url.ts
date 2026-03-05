import { getApiBaseUrl } from '../services/http/client'

function isAbsoluteLikeUrl(value: string) {
  return (
    value.startsWith('http://') ||
    value.startsWith('https://') ||
    value.startsWith('//') ||
    value.startsWith('data:') ||
    value.startsWith('blob:')
  )
}

export function resolveApiAssetUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) {
    return null
  }

  const normalized = rawUrl.trim()
  if (!normalized) {
    return null
  }

  if (isAbsoluteLikeUrl(normalized)) {
    return normalized
  }

  try {
    const fallbackOrigin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
    const apiOrigin = new URL(getApiBaseUrl(), fallbackOrigin).origin

    return new URL(normalized, apiOrigin).toString()
  } catch {
    return normalized
  }
}
