import axios, { AxiosHeaders, type AxiosError, type AxiosResponse } from 'axios'

import {
  clearStoredAuthSession,
  getStoredAccessToken,
} from '../../features/auth/utils/authSessionStorage'
import { store } from '../../store'
import { signOut } from '../../store/slices/authSlice'
import { getApiBaseUrl } from './client'

export const apiAxios = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: Number.parseInt(import.meta.env.VITE_API_REQUEST_TIMEOUT_MS ?? '', 10) || 15000,
  headers: {
    Accept: 'application/json',
  },
})

apiAxios.interceptors.request.use((config) => {
  const token = getStoredAccessToken()

  if (token) {
    const headers =
      config.headers instanceof AxiosHeaders
        ? config.headers
        : new AxiosHeaders(config.headers)

    headers.set('Authorization', `Bearer ${token}`)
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

    if (
      response &&
      typeof response.data === 'string' &&
      !String(contentType ?? '').includes('application/json')
    ) {
      const preview = response.data.slice(0, 120).replace(/\s+/g, ' ').trim()
      const url = `${response.config?.baseURL ?? ''}${response.config?.url ?? ''}`

      return Promise.reject(
        new Error(
          `Expected JSON from ${url || 'API'} but received ${contentType || 'unknown content-type'}${preview ? `: ${preview}` : ''}`,
        ),
      )
    }

    if (axiosError?.response?.status === 401) {
      clearStoredAuthSession()
      store.dispatch(signOut())
    }

    return Promise.reject(error)
  },
)
