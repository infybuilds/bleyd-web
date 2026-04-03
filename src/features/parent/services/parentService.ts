import axios, { type AxiosError } from 'axios'
import { apiAxios } from '../../../services/http/axiosClient'
import type { ChildAccountUpgradeSummary } from '../../auth/services/authService'
import type {
  ManagedChildProfile,
  ManagedChildProfilesResponse,
  SaveChildProfilePayload,
} from '../types/parent'

type SaveChildProfileResponse = {
  message: string
  data: ManagedChildProfile
}

type ChildAccountUpgradeResponse = {
  message: string
  data: ChildAccountUpgradeSummary
}

type ParentRequestResponse = {
  data: {
    id: number
    request_type: 'parent_access' | 'additional_child_slot'
    status: 'for_verification' | 'approved' | 'declined' | 'cancelled'
  }
}

export class ChildProfileApiError extends Error {
  fieldErrors: Record<string, string[]>

  constructor(message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ChildProfileApiError'
    this.fieldErrors = fieldErrors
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

function toChildProfileApiError(error: unknown, fallbackMessage: string): Error {
  if (error instanceof ChildProfileApiError) {
    return error
  }

  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError
    const payload = axiosError.response?.data as
      | { message?: string; errors?: Record<string, string[] | string> }
      | string
      | undefined

    if (typeof payload === 'object' && payload !== null) {
      const fieldErrors = normalizeFieldErrors(payload.errors)
      return new ChildProfileApiError(payload.message ?? fallbackMessage, fieldErrors)
    }

    if (typeof payload === 'string' && payload.trim()) {
      return new ChildProfileApiError(payload.trim())
    }

    return new ChildProfileApiError(axiosError.message || fallbackMessage)
  }

  if (error instanceof Error) {
    return error
  }

  return new Error(fallbackMessage)
}

export async function fetchChildren(): Promise<ManagedChildProfilesResponse> {
  try {
    const response = await apiAxios.get<ManagedChildProfilesResponse>('/parent/children')
    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to load child profiles.')
  }
}

export async function createChildProfile(payload: SaveChildProfilePayload): Promise<SaveChildProfileResponse> {
  try {
    const response = await apiAxios.post<SaveChildProfileResponse>('/parent/children', payload)
    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to create child profile.')
  }
}

export async function updateChildProfile(
  childId: number,
  payload: Partial<SaveChildProfilePayload>,
): Promise<SaveChildProfileResponse> {
  try {
    const response = await apiAxios.patch<SaveChildProfileResponse>(`/parent/children/${childId}`, payload)
    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to update child profile.')
  }
}

export async function removeChildProfile(childId: number): Promise<{ message: string }> {
  try {
    const response = await apiAxios.delete<{ message: string }>(`/parent/children/${childId}`)
    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to remove child profile.')
  }
}

export async function initiateChildAccountUpgrade(
  childId: number,
  email: string,
): Promise<ChildAccountUpgradeResponse> {
  try {
    const response = await apiAxios.post<ChildAccountUpgradeResponse>(
      `/parent/children/${childId}/upgrade-account`,
      { email: email.trim() },
    )

    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to start the child account upgrade.')
  }
}

export async function requestAdditionalChildSlot(
  idFrontImage: File,
  idBackImage?: File | null,
): Promise<ParentRequestResponse> {
  try {
    const formData = new FormData()
    formData.append('request_type', 'additional_child_slot')
    formData.append('id_front_image', idFrontImage)

    if (idBackImage instanceof File) {
      formData.append('id_back_image', idBackImage)
    }

    const response = await apiAxios.post<ParentRequestResponse>('/parent-requests', formData)
    return response.data
  } catch (error) {
    throw toChildProfileApiError(error, 'Unable to submit the additional slot request.')
  }
}
