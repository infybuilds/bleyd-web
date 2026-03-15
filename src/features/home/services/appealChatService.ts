import { apiRequest } from '../../../services/http/client'
import type { HomepageFetchResult } from './homepageService'

export interface AppealChatMessage {
  id: number
  incident_report_id: number
  user_id: number
  message: string
  created_at: string
  updated_at: string
  author_user: { id: number; name: string; username: string } | null
}

type DataEnvelope<T> = {
  data: T
}

export async function fetchAppealMessages(
  reportId: number,
  token: string | null,
  signal?: AbortSignal,
): Promise<HomepageFetchResult<AppealChatMessage[]>> {
  if (!token) {
    return { data: [], source: 'api' }
  }

  const response = await apiRequest<DataEnvelope<AppealChatMessage[]>>(
    `/incidents/reports/${reportId}/messages`,
    { token, signal },
  )

  return { data: response.data ?? [], source: 'api' }
}

export async function sendAppealMessage(
  reportId: number,
  token: string | null,
  message: string,
): Promise<HomepageFetchResult<AppealChatMessage>> {
  if (!token) {
    throw new Error('Authentication required.')
  }

  const response = await apiRequest<DataEnvelope<AppealChatMessage>>(
    `/incidents/reports/${reportId}/messages`,
    { method: 'POST', token, body: { message } },
  )

  if (!response.data) {
    throw new Error('Unable to send appeal message.')
  }

  return { data: response.data, source: 'api' }
}
