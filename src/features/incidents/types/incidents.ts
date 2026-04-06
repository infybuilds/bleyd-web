export type ReportStatus = 'open' | 'under_review' | 'resolved' | 'rejected' | 'closed'

export type ReportResource = {
  id: number
  status: ReportStatus
  details: string | null
  category: string | null
  source_type: string | null
  source_id: number | null
  severity: string | null
  reported_user_id: number | null
  reporter_user_id: number | null
  reporter_is_anonymous: boolean
  created_at: string | null
}

export type ReportCommentResource = {
  id: number
  comment: string
  is_internal: boolean
  author_user_id: number | null
  author_user?: { blader_name?: string | null } | null
  created_at: string | null
}
