import { queryOptions } from '@tanstack/react-query'
import axios, { type AxiosError } from 'axios'

import { queryClient } from '../../../lib/query-client'
import { withExternalAbortSignal } from '../../../lib/query-helpers'
import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiAssetUrl } from '../../../utils/asset-url'
import type { AuthCapabilities } from '../types/authCapabilities'
import { clearStoredActiveProfileId, getStoredActiveProfileId } from '../utils/authSessionStorage'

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
  birthday: string
  blader_name: string
  email: string
  password: string
  password_confirmation: string
  region_id: number
  province_id: number
  city_id: number
}

export type RegisterResponse = {
  message: string
  account?: AuthAccount
  active_profile?: AuthProfileSummary
  profiles?: AuthProfileSummary[]
  user: {
    id: number
    email: string
    blader_name: string
    first_name?: string | null
    last_name?: string | null
    birthday?: string | null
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

export type AuthAccount = {
  id: number
  email?: string | null
  blader_name?: string | null
  roles?: string[]
}

export type AuthProfileSummary = {
  id: number
  kind: 'account' | 'child'
  owner_user_id?: number | null
  user_id?: number | null
  child_profile_id?: number | null
  blader_name: string
  first_name?: string | null
  last_name?: string | null
  gender?: 'male' | 'female' | 'do_not_specify' | null
  birthday?: string | null
  profile_image_path?: string | null
  profile_image_url?: string | null
  address?: {
    region_id?: number | null
    province_id?: number | null
    city_id?: number | null
    region?: string | null
    province?: string | null
    city?: string | null
  } | null
  can_upgrade_to_account?: boolean
  has_pending_account_upgrade?: boolean
  account_upgrade_status?: 'pending' | 'completed' | 'expired' | 'cancelled' | null
  account_upgrade_expires_at?: string | null
}

export type AuthUser = {
  id: number
  account_user_id?: number | null
  active_profile_id?: number | null
  active_profile_kind?: 'account' | 'child' | null
  email: string
  blader_name: string
  first_name?: string | null
  last_name?: string | null
  gender?: 'male' | 'female' | 'do_not_specify' | null
  birthday?: string | null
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

export type AuthProfileResponse = {
  account: AuthAccount
  active_profile: AuthProfileSummary
  profiles: AuthProfileSummary[]
  user: AuthUser
}

export type AuthSessionResponse = {
  authenticated: boolean
  account: AuthAccount | null
  active_profile: AuthProfileSummary | null
  profiles: AuthProfileSummary[]
  user: AuthUser | null
}

export type AuthSummaryResponse = AuthSessionResponse

export type AuthenticatedAuthSessionResponse = AuthSessionResponse & {
  authenticated: true
  account: AuthAccount
  active_profile: AuthProfileSummary
  user: AuthUser
}

export type LoginResponse = AuthProfileResponse

export type UpdateProfilePayload = {
  first_name?: string
  last_name?: string
  gender?: 'male' | 'female' | 'do_not_specify'
  birthday?: string
  region_id?: number
  province_id?: number
  city_id?: number
  profile_image?: File | null
  remove_profile_image?: boolean
}

export type UpdateProfileResponse = {
  message: string
  account: AuthAccount
  active_profile: AuthProfileSummary
  profiles: AuthProfileSummary[]
  user: AuthUser
}

export type ResendVerificationResponse = {
  message: string
}

export type ForgotPasswordPayload = {
  email: string
}

export type ForgotPasswordResponse = {
  message: string
}

export type ResetPasswordPayload = {
  email: string
  token: string
  password: string
  password_confirmation: string
}

export type ResetPasswordResponse = {
  message: string
}

export type LogoutResponse = {
  message: string
}

export type ChildAccountUpgradeSummary = {
  id: number
  status: 'pending' | 'completed' | 'expired' | 'cancelled'
  email_hint?: string | null
  expires_at?: string | null
  completed_at?: string | null
  child_profile: {
    id: number
    blader_name?: string | null
    first_name?: string | null
    last_name?: string | null
  }
}

export type ChildAccountUpgradeClaimResponse = {
  data: ChildAccountUpgradeSummary
}

export type CompleteChildAccountUpgradePayload = {
  token: string
  password: string
  password_confirmation: string
}

export type CompleteChildAccountUpgradeResponse = {
  message: string
  data: ChildAccountUpgradeSummary
}

export type OrganizerRequestResponse = {
  message?: string
  data?: {
    id?: number
    requester_user_id?: number
    status?: string
  }
}

export type ParentRequestItem = {
  id: number
  requester_user_id: number
  request_type: 'parent_access' | 'additional_child_slot'
  status: 'for_verification' | 'approved' | 'declined' | 'cancelled'
  requested_additional_slots?: number | null
  id_front_image?: string | null
  id_back_image?: string | null
}

export type ParentRequestResponse = {
  data: ParentRequestItem
}

const AUTH_PROFILE_STALE_TIME_MS = 15_000
const LOCATION_QUERY_STALE_TIME_MS = 60 * 60 * 1000

const authQueryKeys = {
  profile: (tokenKey: string) => ['auth', 'profile', tokenKey] as const,
  locations: {
    regions: () => ['auth', 'locations', 'regions'] as const,
    provinces: (regionId: number) => ['auth', 'locations', 'provinces', regionId] as const,
    cities: (provinceId: number) => ['auth', 'locations', 'cities', provinceId] as const,
  },
}

function currentProfileTokenKey() {
  const activeProfileId = getStoredActiveProfileId()

  if (typeof activeProfileId === 'number' && activeProfileId > 0) {
    return `profile:${activeProfileId}`
  }

  return 'account'
}

export function invalidateAuthProfileCache() {
  void queryClient.removeQueries({ queryKey: ['auth', 'profile'] })
}

export async function cancelInFlightAuthProfileQueries() {
  await queryClient.cancelQueries({ queryKey: ['auth', 'profile'] })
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

function normalizeAuthProfile(profile: AuthProfileSummary): AuthProfileSummary {
  return {
    ...profile,
    profile_image_url: resolveApiAssetUrl(profile.profile_image_url ?? null),
  }
}

function normalizeAuthProfileResponse(response: AuthProfileResponse): AuthProfileResponse {
  return {
    ...response,
    active_profile: normalizeAuthProfile(response.active_profile),
    profiles: Array.isArray(response.profiles)
      ? response.profiles.map((profile) => normalizeAuthProfile(profile))
      : [],
    user: normalizeAuthUser(response.user),
  }
}

function normalizeAuthSessionResponse(response: AuthSessionResponse): AuthSessionResponse {
  return {
    ...response,
    active_profile: response.active_profile
      ? normalizeAuthProfile(response.active_profile)
      : null,
    profiles: Array.isArray(response.profiles)
      ? response.profiles.map((profile) => normalizeAuthProfile(profile))
      : [],
    user: response.user ? normalizeAuthUser(response.user) : null,
  }
}

function normalizeLoginResponse(response: LoginResponse): LoginResponse {
  const normalized = normalizeAuthProfileResponse(response)

  return {
    ...response,
    ...normalized,
  }
}

function normalizeUpdateProfileResponse(response: UpdateProfileResponse): UpdateProfileResponse {
  const normalized = normalizeAuthProfileResponse(response)

  return {
    ...response,
    ...normalized,
  }
}

function shouldRetryWithoutStoredProfile(error: unknown) {
  if (!axios.isAxiosError(error)) {
    return false
  }

  const status = error.response?.status ?? 0
  if (status !== 403 && status !== 422) {
    return false
  }

  const payload = error.response?.data as { message?: string } | string | undefined
  const message =
    typeof payload === 'string'
      ? payload
      : typeof payload?.message === 'string'
        ? payload.message
        : ''

  return message.toLowerCase().includes('selected player profile')
}

async function requestAuthProfile(signal?: AbortSignal, retryWithoutStoredProfile = true) {
  try {
    const response = await apiAxios.get<AuthProfileResponse>('/auth/profile', { signal })
    return normalizeAuthProfileResponse(response.data)
  } catch (error) {
    if (retryWithoutStoredProfile && shouldRetryWithoutStoredProfile(error)) {
      clearStoredActiveProfileId()
      return requestAuthProfile(signal, false)
    }

    throw toAuthApiError(error, 'Unable to load your profile.')
  }
}

async function requestAuthSession(signal?: AbortSignal, retryWithoutStoredProfile = true) {
  try {
    const response = await apiAxios.get<AuthSessionResponse>('/auth/session', { signal })
    return normalizeAuthSessionResponse(response.data)
  } catch (error) {
    if (retryWithoutStoredProfile && shouldRetryWithoutStoredProfile(error)) {
      clearStoredActiveProfileId()
      return requestAuthSession(signal, false)
    }

    throw toAuthApiError(error, 'Unable to load your session.')
  }
}

async function requestAuthSummary(signal?: AbortSignal, retryWithoutStoredProfile = true) {
  try {
    const response = await apiAxios.get<AuthSummaryResponse>('/auth/summary', { signal })
    return normalizeAuthSessionResponse(response.data)
  } catch (error) {
    if (retryWithoutStoredProfile && shouldRetryWithoutStoredProfile(error)) {
      clearStoredActiveProfileId()
      return requestAuthSummary(signal, false)
    }

    throw toAuthApiError(error, 'Unable to load your session summary.')
  }
}

function getAuthProfileQueryKey() {
  return authQueryKeys.profile(currentProfileTokenKey())
}

export function getRegionsQueryOptions() {
  return queryOptions({
    queryKey: authQueryKeys.locations.regions(),
    staleTime: LOCATION_QUERY_STALE_TIME_MS,
    queryFn: async ({ signal }) => {
      try {
        const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
          '/locations/regions',
          { signal },
        )

        return response.data.data ?? []
      } catch (error) {
        throw toAuthApiError(error, 'Unable to load regions.')
      }
    },
  })
}

export function getProvincesQueryOptions(regionId: number) {
  return queryOptions({
    queryKey: authQueryKeys.locations.provinces(regionId),
    staleTime: LOCATION_QUERY_STALE_TIME_MS,
    queryFn: async ({ signal }) => {
      try {
        const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
          `/locations/regions/${regionId}/provinces`,
          { signal },
        )

        return response.data.data ?? []
      } catch (error) {
        throw toAuthApiError(error, 'Unable to load provinces.')
      }
    },
  })
}

export function getCitiesQueryOptions(provinceId: number) {
  return queryOptions({
    queryKey: authQueryKeys.locations.cities(provinceId),
    staleTime: LOCATION_QUERY_STALE_TIME_MS,
    queryFn: async ({ signal }) => {
      try {
        const response = await apiAxios.get<LocationEnvelope<AuthLocationOption>>(
          `/locations/provinces/${provinceId}/cities`,
          { signal },
        )

        return response.data.data ?? []
      } catch (error) {
        throw toAuthApiError(error, 'Unable to load cities.')
      }
    },
  })
}

export function getAuthProfileQueryOptions() {
  return queryOptions({
    queryKey: getAuthProfileQueryKey(),
    staleTime: AUTH_PROFILE_STALE_TIME_MS,
    queryFn: ({ signal }) => requestAuthProfile(signal),
  })
}

export function fetchRegions(signal?: AbortSignal) {
  return withExternalAbortSignal(
    queryClient.fetchQuery(getRegionsQueryOptions()),
    signal,
  )
}

export function fetchProvinces(regionId: number, signal?: AbortSignal) {
  return withExternalAbortSignal(
    queryClient.fetchQuery(getProvincesQueryOptions(regionId)),
    signal,
  )
}

export function fetchCities(provinceId: number, signal?: AbortSignal) {
  return withExternalAbortSignal(
    queryClient.fetchQuery(getCitiesQueryOptions(provinceId)),
    signal,
  )
}

export async function registerUser(payload: RegisterPayload) {
  try {
    const response = await apiAxios.post<RegisterResponse>('/auth/register', payload)
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to register right now.')
  }
}

export async function loginUser(payload: LoginPayload): Promise<LoginResponse> {
  const login = payload.login.trim()

  try {
    await cancelInFlightAuthProfileQueries()

    const response = await apiAxios.post<LoginResponse>('/auth/login', {
      login,
      password: payload.password,
      device_name: payload.device_name?.trim() || 'bleyd-web',
    })

    invalidateAuthProfileCache()
    return normalizeLoginResponse(response.data)
  } catch (error) {
    throw toAuthApiError(error, 'Unable to sign in right now.')
  }
}

export async function fetchAuthSession(signal?: AbortSignal) {
  return requestAuthSession(signal)
}

export async function fetchAuthSummary(signal?: AbortSignal) {
  return requestAuthSummary(signal)
}

export function fetchAuthProfile(signal?: AbortSignal) {
  return withExternalAbortSignal(
    queryClient.fetchQuery(getAuthProfileQueryOptions()),
    signal,
  )
}

export function refreshAuthProfile(signal?: AbortSignal) {
  invalidateAuthProfileCache()
  return fetchAuthProfile(signal)
}

function appendIfPresent(formData: FormData, key: string, value: string | number | boolean | null | undefined) {
  if (value === undefined || value === null) {
    return
  }

  formData.append(key, String(value))
}

export async function updateAuthProfile(payload: UpdateProfilePayload): Promise<UpdateProfileResponse> {
  const formData = new FormData()

  appendIfPresent(formData, 'first_name', payload.first_name)
  appendIfPresent(formData, 'last_name', payload.last_name)
  appendIfPresent(formData, 'gender', payload.gender)
  appendIfPresent(formData, 'birthday', payload.birthday)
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
    const nextProfile = normalizeUpdateProfileResponse(response.data)

    queryClient.setQueryData(getAuthProfileQueryKey(), {
      account: nextProfile.account,
      active_profile: nextProfile.active_profile,
      profiles: nextProfile.profiles,
      user: nextProfile.user,
    } satisfies AuthProfileResponse)

    return nextProfile
  } catch (error) {
    throw toAuthApiError(error, 'Unable to update your profile.')
  }
}

export async function logoutUser() {
  try {
    const response = await apiAxios.post<LogoutResponse>('/auth/logout')
    invalidateAuthProfileCache()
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

export async function forgotPassword(payload: ForgotPasswordPayload) {
  try {
    const response = await apiAxios.post<ForgotPasswordResponse>('/auth/forgot-password', {
      email: payload.email.trim(),
    })

    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to send reset instructions right now.')
  }
}

export async function resetPassword(payload: ResetPasswordPayload) {
  try {
    const response = await apiAxios.post<ResetPasswordResponse>('/auth/reset-password', {
      email: payload.email.trim(),
      token: payload.token.trim(),
      password: payload.password,
      password_confirmation: payload.password_confirmation,
    })

    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to reset password right now.')
  }
}

export async function fetchChildAccountUpgradeClaim(token: string): Promise<ChildAccountUpgradeSummary> {
  try {
    const response = await apiAxios.get<ChildAccountUpgradeClaimResponse>(
      `/auth/child-account-upgrades/${encodeURIComponent(token.trim())}`,
    )

    return response.data.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to load this account upgrade link.')
  }
}

export async function completeChildAccountUpgrade(
  payload: CompleteChildAccountUpgradePayload,
): Promise<CompleteChildAccountUpgradeResponse> {
  try {
    const response = await apiAxios.post<CompleteChildAccountUpgradeResponse>(
      `/auth/child-account-upgrades/${encodeURIComponent(payload.token.trim())}/complete`,
      {
        password: payload.password,
        password_confirmation: payload.password_confirmation,
      },
    )

    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to complete this account upgrade right now.')
  }
}

function buildIdUploadFormData(idFrontImage: File, idBackImage?: File | null): FormData {
  const formData = new FormData()
  formData.append('id_front_image', idFrontImage)

  if (idBackImage instanceof File) {
    formData.append('id_back_image', idBackImage)
  }

  return formData
}

export async function createOrganizerRequest(idFrontImage: File, idBackImage?: File | null) {
  try {
    const response = await apiAxios.post<OrganizerRequestResponse>(
      '/organizer-requests',
      buildIdUploadFormData(idFrontImage, idBackImage),
    )
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to submit organizer request.')
  }
}

export async function cancelOrganizerRequest(requestId: number) {
  try {
    const response = await apiAxios.delete<OrganizerRequestResponse>(`/organizer-requests/${requestId}`)
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to cancel organizer request.')
  }
}

export async function createParentRequest(idFrontImage: File, idBackImage?: File | null) {
  try {
    const formData = buildIdUploadFormData(idFrontImage, idBackImage)
    const response = await apiAxios.post<ParentRequestResponse>(
      '/parent-requests',
      formData,
    )
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to submit parent request.')
  }
}

export async function cancelParentRequest(requestId: number) {
  try {
    const response = await apiAxios.delete<ParentRequestResponse>(`/parent-requests/${requestId}`)
    return response.data
  } catch (error) {
    throw toAuthApiError(error, 'Unable to cancel parent request.')
  }
}
