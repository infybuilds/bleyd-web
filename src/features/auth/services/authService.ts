import axios, { type AxiosError } from 'axios'

import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiAssetUrl } from '../../../utils/asset-url'
import type { AuthCapabilities } from '../types/authCapabilities'

type LocationEnvelope<T> = {
  data: T[]
}

export type AuthLocationOption = {
  id: number
  name: string
  region_id?: number
  province_id?: number
  psgc_code?: string | null
}

export type RegisterPayload = {
  first_name: string
  last_name: string
  gender: 'male' | 'female' | 'do_not_specify'
  username: string
  email: string
  password: string
  password_confirmation: string
  region_id: number
  province_id: number
  city_id: number
}

export type RegisterResponse = {
  message: string
  user: {
    id: number
    email: string
    username: string
    first_name?: string | null
    last_name?: string | null
    roles?: string[]
    email_verified_at?: string | null
    address?: {
      region_id?: number | null
      province_id?: number | null
      city_id?: number | null
      region?: string | null
      province?: string | null
      city?: string | null
    } | null
  }
}

export type AuthUser = {
  id: number
  name?: string | null
  email: string
  username: string
  first_name?: string | null
  last_name?: string | null
  gender?: 'male' | 'female' | 'do_not_specify' | null
  profile_image_path?: string | null
  profile_image_url?: string | null
  roles?: string[]
  capabilities?: Partial<AuthCapabilities>
  email_verified_at?: string | null
  address?: {
    region_id?: number | null
    province_id?: number | null
    city_id?: number | null
    region?: string | null
    province?: string | null
    city?: string | null
  } | null
}

export type LoginPayload = {
  login: string
  password: string
  device_name?: string
}

export type LoginResponse = {
  token_type: 'Bearer' | string
  access_token: string
  user: AuthUser
}

export type AuthProfileResponse = {
  user: AuthUser
}

export type UpdateProfilePayload = {
  first_name?: string
  last_name?: string
  username?: string
  gender?: 'male' | 'female' | 'do_not_specify'
  region_id?: number
  province_id?: number
  city_id?: number
  profile_image?: File | null
  remove_profile_image?: boolean
}

export type UpdateProfileResponse = {
  message: string
  user: AuthUser
}

export type ResendVerificationResponse = {
  message: string
}

export type LogoutResponse = {
  message: string
}

export type OrganizerRequestResponse = {
  message: string
}

const AUTH_PROFILE_CACHE_TTL_MS = 15_000
let authProfileInFlight: Promise<AuthProfileResponse> | null = null
let authProfileCached:
  | { fetchedAt: number; value: AuthProfileResponse }
  | null = null

export function invalidateAuthProfileCache() {
  authProfileCached = null
  authProfileInFlight = null
}

export class AuthApiError extends Error {
  status: number
  fieldErrors: Record<string, string[]>
  verificationRequired: boolean

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {},
    options?: {
      verificationRequired?: boolean
    },
  ) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.verificationRequired = Boolean(options?.verificationRequired)
  }
}

function normalizeFieldErrors(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object') {
    return {}
  }

  const output: Record<string, string[]> = {}

  for (const [key, entry] of Object.entries(value)) {
    if (Array.isArray(entry)) {
      output[key] = entry.map((item) => String(item))
      continue
    }

    if (entry != null) {
      output[key] = [String(entry)]
    }
  }

  return output
}

function toAuthApiError(
  error: unknown,
  fallbackMessage: string,
): AuthApiError | Error {
  if (error instanceof AuthApiError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError
    const status = axiosError.response?.status ?? 0
    const payload = axiosError.response?.data as
      | { message?: string; errors?: Record<string, string[]>; verification_required?: boolean }
      | string
      | undefined

    if (typeof payload === 'object' && payload !== null) {
      return new AuthApiError(
        payload.message ?? fallbackMessage,
        status,
        normalizeFieldErrors(payload.errors),
        { verificationRequired: payload.verification_required === true },
      )
    }

    if (typeof payload === 'string' && payload.trim()) {
      return new AuthApiError(payload.trim(), status)
    }

    return new AuthApiError(axiosError.message || fallbackMessage, status)
  }

  if (error instanceof Error) {
    return error
  }

  return new Error(fallbackMessage)
}

function normalizeAuthUser(user: AuthUser): AuthUser {
  return {
    ...user,
    profile_image_url: resolveApiAssetUrl(user.profile_image_url ?? null),
  }
}

export async function fetchRegions(signal?: AbortSignal) {
  try {
    const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
      '/locations/regions',
      { signal },
    )

    return response.data.data ?? []
  } catch (error) {
    throw toAuthApiError(error, 'Unable to load regions.')
  }
}

export async function fetchProvinces(regionId: number, signal?: AbortSignal) {
  try {
    const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
      `/locations/regions/${regionId}/provinces`,
      { signal },
    )

    return response.data.data ?? []
  } catch (error) {
    throw toAuthApiError(error, 'Unable to load provinces.')
  }
}

export async function fetchCities(provinceId: number, signal?: AbortSignal) {
  try {
    const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
      `/locations/provinces/${provinceId}/cities`,
      { signal },
    )

    return response.data.data ?? []
  } catch (error) {
    throw toAuthApiError(error, 'Unable to load cities.')
  }
}

export async function registerUser(payload: RegisterPayload) {
  try {
    const response = await apiAxios.post<RegisterResponse>('/auth/register', payload)
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to register right now.')
  }
}

export async function loginUser(payload: LoginPayload) {
  const login = payload.login.trim()

  try {
    const response = await apiAxios.post<LoginResponse>('/auth/login', {
      login,
      password: payload.password,
      device_name: payload.device_name?.trim() || 'bleyd-web',
    })

    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to sign in right now.')
  }
}

export async function fetchAuthProfile() {
  const now = Date.now()
  if (
    authProfileCached &&
    now - authProfileCached.fetchedAt < AUTH_PROFILE_CACHE_TTL_MS
  ) {
    return authProfileCached.value
  }

  if (authProfileInFlight) {
    return authProfileInFlight
  }

  authProfileInFlight = (async () => {
    try {
      const response = await apiAxios.get<AuthProfileResponse>('/auth/profile')
      const normalizedResponse: AuthProfileResponse = {
        user: normalizeAuthUser(response.data.user),
      }

      authProfileCached = {
        fetchedAt: Date.now(),
        value: normalizedResponse,
      }
      return normalizedResponse
    } catch (error) {
      throw toAuthApiError(error, 'Unable to load your profile.')
    } finally {
      authProfileInFlight = null
    }
  })()

  return authProfileInFlight
}

function appendIfPresent(formData: FormData, key: string, value: string | number | boolean | null | undefined) {
  if (value === undefined || value === null) {
    return
  }

  formData.append(key, String(value))
}

export async function updateAuthProfile(payload: UpdateProfilePayload) {
  const formData = new FormData()

  appendIfPresent(formData, 'first_name', payload.first_name)
  appendIfPresent(formData, 'last_name', payload.last_name)
  appendIfPresent(formData, 'username', payload.username)
  appendIfPresent(formData, 'gender', payload.gender)
  appendIfPresent(formData, 'region_id', payload.region_id)
  appendIfPresent(formData, 'province_id', payload.province_id)
  appendIfPresent(formData, 'city_id', payload.city_id)

  if (payload.profile_image instanceof File) {
    formData.append('profile_image', payload.profile_image)
  }

  if (payload.remove_profile_image === true) {
    formData.append('remove_profile_image', '1')
  }

  try {
    const response = await apiAxios.patch<UpdateProfileResponse>('/auth/profile', formData)
    const normalizedUser = normalizeAuthUser(response.data.user)
    const nextProfile = { user: normalizedUser }

    authProfileCached = {
      fetchedAt: Date.now(),
      value: nextProfile,
    }

    return {
      ...response.data,
      user: normalizedUser,
    }
  } catch (error) {
    throw toAuthApiError(error, 'Unable to update your profile.')
  }
}

export async function logoutUser() {
  try {
    const response = await apiAxios.post<LogoutResponse>('/auth/logout')
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to log out right now.')
  }
}

export async function resendVerificationEmail(email: string) {
  try {
    const response = await apiAxios.post<ResendVerificationResponse>(
      '/auth/resend-verification',
      { email },
    )

    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to resend verification email.')
  }
}

export async function createOrganizerRequest() {
  try {
    const response = await apiAxios.post<OrganizerRequestResponse>('/organizer-requests')
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to submit organizer request.')
  }
}
