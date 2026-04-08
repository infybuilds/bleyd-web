import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'

export type SponsorItem = {
  id: number
  name: string
  description: string
  picture_url: string | null
  status: 'active' | 'inactive'
  created_at: string | null
  updated_at: string | null
}

type PaginatedResponse<T> = {
  data: T[]
  meta: { current_page: number; last_page: number; total: number }
  links: Record<string, string | null>
}

export async function fetchSponsors(page = 1, perPage = 25) {
  try {
    const response = await apiAxios.get<PaginatedResponse<SponsorItem>>(
      '/admin/sponsors',
      { params: { page, per_page: perPage } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load sponsors.'))
  }
}

export async function createSponsor(data: FormData) {
  try {
    const response = await apiAxios.post<{ data: SponsorItem; message: string }>(
      '/admin/sponsors',
      data,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to create sponsor.'))
  }
}

export async function updateSponsor(id: number, data: FormData) {
  try {
    data.append('_method', 'PUT')
    const response = await apiAxios.post<{ data: SponsorItem; message: string }>(
      `/admin/sponsors/${id}`,
      data,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update sponsor.'))
  }
}

export async function deleteSponsor(id: number) {
  try {
    await apiAxios.delete(`/admin/sponsors/${id}`)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to delete sponsor.'))
  }
}
