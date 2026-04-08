import { apiAxios } from '../../../services/http/axiosClient'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'

export type NewsArticleItem = {
  id: number
  title: string
  summary: string
  description: string | null
  picture_url: string | null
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

export async function fetchNewsArticles(page = 1, perPage = 25) {
  try {
    const response = await apiAxios.get<PaginatedResponse<NewsArticleItem>>(
      '/admin/news',
      { params: { page, per_page: perPage } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load news articles.'))
  }
}

export async function createNewsArticle(data: FormData) {
  try {
    const response = await apiAxios.post<{ data: NewsArticleItem; message: string }>(
      '/admin/news',
      data,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to create news article.'))
  }
}

export async function updateNewsArticle(id: number, data: FormData) {
  try {
    data.append('_method', 'PUT')
    const response = await apiAxios.post<{ data: NewsArticleItem; message: string }>(
      `/admin/news/${id}`,
      data,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update news article.'))
  }
}

export async function deleteNewsArticle(id: number) {
  try {
    await apiAxios.delete(`/admin/news/${id}`)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to delete news article.'))
  }
}
