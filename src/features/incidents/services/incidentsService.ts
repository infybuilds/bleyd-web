import { apiRequest } from '../../../services/http/client'
import type { ReportResource, ReportCommentResource } from '../types/incidents'

type DataEnvelope<T> = { data: T }
type CollectionEnvelope<T> = { data: T[] }

export async function fetchMyReports(
  token: string | null,
  signal?: AbortSignal,
): Promise<ReportResource[]> {
  if (!token) return []
  const res = await apiRequest<CollectionEnvelope<ReportResource>>(
    '/incidents/reports?per_page=50',
    { token, signal },
  )
  return res.data ?? []
}

export async function fetchReportComments(
  reportId: number,
  token: string | null,
  signal?: AbortSignal,
): Promise<ReportCommentResource[]> {
  if (!token) return []
  const res = await apiRequest<CollectionEnvelope<ReportCommentResource>>(
    `/incidents/reports/${reportId}/comments?per_page=50`,
    { token, signal },
  )
  return res.data ?? []
}

export async function admitReport(
  reportId: number,
  token: string,
  payload?: { message?: string },
): Promise<ReportResource> {
  const response = await apiRequest<DataEnvelope<ReportResource>>(`/incidents/reports/${reportId}/admit`, {
    method: 'POST',
    token,
    body: payload ?? {},
  })

  return response.data
}

export async function appealReport(
  reportId: number,
  token: string,
  payload: { message: string },
): Promise<ReportResource> {
  const response = await apiRequest<DataEnvelope<ReportResource>>(`/incidents/reports/${reportId}/appeal`, {
    method: 'POST',
    token,
    body: payload,
  })

  return response.data
}
