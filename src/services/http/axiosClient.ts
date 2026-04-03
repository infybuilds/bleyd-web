import axios, { AxiosHeaders, type AxiosError, type AxiosResponse } from 'axios'

import {
  clearLegacyStoredAuthSession,
  getStoredActiveProfileId,
} from '../../features/auth/utils/authSessionStorage'
import { store } from '../../store'
import { bootstrapGuest } from '../../store/slices/authSlice'
import { ensureCsrfCookie, getApiBaseUrl } from './client'

export const apiAxios = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: Number.parseInt(import.meta.env.VITE_API_REQUEST_TIMEOUT_MS ?? '', 10) || 15000,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

apiAxios.interceptors.request.use(async (config) => {
  const method = String(config.method ?? 'get').toUpperCase()
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS'

  if (isMutation) {
    await ensureCsrfCookie()
  }

  const activeProfileId = getStoredActiveProfileId()
  if (activeProfileId && activeProfileId > 0) {
    const headers =
      config.headers instanceof AxiosHeaders
        ? config.headers
        : new AxiosHeaders(config.headers)

    headers.set('X-Active-Player-Profile', String(activeProfileId))
    config.headers = headers
  }

  return config
})

apiAxios.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError | unknown) => {
    const axiosError = axios.isAxiosError(error) ? error : undefined
    const response = axiosError?.response
    const contentType = response?.headers?.['content-type']
    const isJsonResponse = String(contentType ?? '').includes('application/json')

    if (axiosError?.response?.status === 401 && store.getState().auth.isAuthenticated) {
      clearLegacyStoredAuthSession()
      store.dispatch(bootstrapGuest())
    }

    if (
      response &&
      typeof response.data === 'string' &&
      !isJsonResponse
    ) {
      const normalizedText = response.data.trim()
      const looksLikeMarkup = normalizedText.startsWith('<')
      const url = `${response.config?.baseURL ?? ''}${response.config?.url ?? ''}`

      if (!looksLikeMarkup) {
        response.data = {
          message:
            normalizedText || (response.status === 401 ? 'Unauthenticated.' : `HTTP ${response.status}`),
        }

        return Promise.reject(axiosError ?? error)
      }

      const preview = response.data.slice(0, 120).replace(/\s+/g, ' ').trim()

      return Promise.reject(
        new Error(
          `Expected JSON from ${url || 'API'} but received ${contentType || 'unknown content-type'}${preview ? `: ${preview}` : ''}`,
        ),
      )
    }

    return Promise.reject(error)
  },
)
