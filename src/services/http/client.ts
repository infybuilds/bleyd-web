type HttpMethod = 'GET' | 'POST' | 'PATCH'

type RequestOptions = {
  method?: HttpMethod
  token?: string | null
  body?: unknown
  signal?: AbortSignal
}

const DEFAULT_API_BASE_URL = '/api/v1'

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

export async function apiRequest<T>(
  path: string,
  { method = 'GET', token, body, signal }: RequestOptions = {},
): Promise<T> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = new Headers()

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(url, {
    method,
    headers,
    signal,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const text = await response.text()
    const message = text || `HTTP ${response.status}`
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
