import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'

export type AnnouncementItem = {
  id: number
  title: string
  content: string
  status: 'active' | 'inactive'
  author_user_id: number
  expires_at: string | null
  created_at: string | null
  updated_at: string | null
  author?: {
    id: number
    blader_name?: string | null
  } | null
}

type PaginatedResponse<T> = {
  data: T[]
  meta: { current_page: number; last_page: number; total: number }
  links: Record<string, string | null>
}

export async function fetchAnnouncements(page = 1, perPage = 25) {
  try {
    const response = await apiAxios.get<PaginatedResponse<AnnouncementItem>>(
      '/admin/announcements',
      { params: { page, per_page: perPage } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load announcements.'))
  }
}

export async function createAnnouncement(data: {
  title: string
  content: string
  status?: string
  expires_at?: string | null
}) {
  try {
    const response = await apiAxios.post<{ data: AnnouncementItem; message: string }>(
      '/admin/announcements',
      data,
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to create announcement.'))
  }
}

export async function updateAnnouncement(
  id: number,
  data: {
    title?: string
    content?: string
    status?: string
    expires_at?: string | null
  },
) {
  try {
    const response = await apiAxios.put<{ data: AnnouncementItem; message: string }>(
      `/admin/announcements/${id}`,
      data,
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update announcement.'))
  }
}

export async function deleteAnnouncement(id: number) {
  try {
    await apiAxios.delete(`/admin/announcements/${id}`)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to delete announcement.'))
  }
}
