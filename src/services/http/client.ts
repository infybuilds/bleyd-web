import { getStoredActiveProfileId } from '../../features/auth/utils/authSessionStorage'

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

type RequestOptions = {
  method?: HttpMethod
  token?: string | null
  body?: unknown
  signal?: AbortSignal
  timeoutMs?: number
}

const DEFAULT_API_BASE_URL = '/api/v1'
const DEFAULT_REQUEST_TIMEOUT_MS = 15000

function normalizeBaseUrl(rawBase?: string) {
  const base = (rawBase ?? DEFAULT_API_BASE_URL).trim()

  if (!base) {
    return DEFAULT_API_BASE_URL
  }

  return base.replace(/\/+$/, '')
}

export function getApiBaseUrl() {
  return normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL)
}

function resolveRequestTimeoutMs(explicitTimeoutMs?: number) {
  if (typeof explicitTimeoutMs === 'number' && Number.isFinite(explicitTimeoutMs) && explicitTimeoutMs > 0) {
    return explicitTimeoutMs
  }

  const envTimeout = Number.parseInt(import.meta.env.VITE_API_REQUEST_TIMEOUT_MS ?? '', 10)
  if (Number.isFinite(envTimeout) && envTimeout > 0) {
    return envTimeout
  }

  return DEFAULT_REQUEST_TIMEOUT_MS
}

export async function apiRequest<T>(
  path: string,
  { method = 'GET', token, body, signal, timeoutMs }: RequestOptions = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = new Headers()
  headers.set('Accept', 'application/json')

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const activeProfileId = getStoredActiveProfileId()
  if (token && activeProfileId && activeProfileId > 0) {
    headers.set('X-Active-Player-Profile', String(activeProfileId))
  }

  const requestTimeoutMs = resolveRequestTimeoutMs(timeoutMs)
  const timeoutController = new AbortController()
  const timeoutId = setTimeout(() => {
    timeoutController.abort(new DOMException('Request timed out', 'TimeoutError'))
  }, requestTimeoutMs)

  const onAbort = () => timeoutController.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort, { once: true })

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      signal: timeoutController.signal,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError' && !signal?.aborted) {
      throw new Error(`Request timed out after ${requestTimeoutMs}ms.`)
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onAbort)
  }

  if (!response.ok) {
    const text = await response.text()
    let message = text || `HTTP ${response.status}`

    if (text) {
      try {
        const parsed = JSON.parse(text) as { message?: string } | null
        if (typeof parsed?.message === 'string' && parsed.message.trim()) {
          message = parsed.message.trim()
        }
      } catch {
        // Not JSON — use raw text as-is.
      }
    }

    throw new Error(message)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') ?? ''

  if (!contentType.includes('application/json')) {
    const text = await response.text()
    const preview = text.slice(0, 120).replace(/\s+/g, ' ').trim()
    throw new Error(
      `Expected JSON from ${url} but received ${contentType || 'unknown content-type'}${preview ? `: ${preview}` : ''}`,
    )
  }

  return (await response.json()) as T
}
