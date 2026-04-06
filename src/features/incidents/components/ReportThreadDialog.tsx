import { useEffect, useRef, useState } from 'react'
import { Loader2, MessageSquareText } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { cn } from '../../../utils/cn'
import { fetchReportComments } from '../services/incidentsService'
import type { ReportCommentResource, ReportResource } from '../types/incidents'

type ReportThreadDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  report: ReportResource | null
  token: string | null
  currentUserId: number | null
}

function formatDateTime(value: string | null) {
  if (!value) return 'Unknown time'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function statusTone(status: ReportResource['status']): 'accent' | 'muted' | 'warning' {
  if (status === 'under_review') return 'accent'
  if (status === 'open') return 'warning'
  return 'muted'
}

function statusLabel(status: ReportResource['status']) {
  if (status === 'under_review') return 'Under Review'
  if (status === 'open') return 'Open'
  if (status === 'resolved') return 'Resolved'
  if (status === 'rejected') return 'Rejected'
  return 'Closed'
}

function resolveCommentMeta(
  comment: ReportCommentResource,
  report: ReportResource,
  currentUserId: number | null,
) {
  const isOwn = currentUserId !== null && comment.author_user_id === currentUserId
  const isReporter = comment.author_user_id !== null && comment.author_user_id === report.reporter_user_id
  const isReportedUser =
    comment.author_user_id !== null && comment.author_user_id === report.reported_user_id

  let roleLabel = 'Admin'
  if (comment.is_internal) {
    roleLabel = 'Internal'
  } else if (isReporter) {
    roleLabel = 'Reporter'
  } else if (isReportedUser) {
    roleLabel = 'Reported Player'
  }

  if (isOwn) {
    return { label: 'You', roleLabel, isOwn, isInternal: comment.is_internal }
  }

  if (isReporter) {
    const isAnonymousToReportedUser =
      report.reporter_is_anonymous && currentUserId !== null && currentUserId === report.reported_user_id

    return {
      label: isAnonymousToReportedUser
        ? 'Anonymous Reporter'
        : comment.author_user?.blader_name ?? 'Reporter',
      roleLabel,
      isOwn,
      isInternal: comment.is_internal,
    }
  }

  if (isReportedUser) {
    return {
      label: comment.author_user?.blader_name ?? 'Reported Player',
      roleLabel,
      isOwn,
      isInternal: comment.is_internal,
    }
  }

  return {
    label: comment.author_user?.blader_name ?? 'Admin',
    roleLabel,
    isOwn,
    isInternal: comment.is_internal,
  }
}

export function ReportThreadDialog({
  open,
  onOpenChange,
  report,
  token,
  currentUserId,
}: ReportThreadDialogProps) {
  const [comments, setComments] = useState<ReportCommentResource[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open || !report || !token) {
      if (!open) {
        setComments([])
        setError(null)
        setIsLoading(false)
      }
      return
    }

    const activeReport = report
    let isMounted = true
    const controller = new AbortController()

    async function load(signal?: AbortSignal, initial = false) {
      if (initial) {
        setIsLoading(true)
      }

      try {
        const result = await fetchReportComments(activeReport.id, token, signal)
        if (!isMounted) return
        setComments(result)
        setError(null)
      } catch (err) {
        if (!isMounted) return

        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }

        setError(err instanceof Error ? err.message : 'Unable to load thread.')
      } finally {
        if (initial && isMounted) {
          setIsLoading(false)
        }
      }
    }

    void load(controller.signal, true)

    return () => {
      isMounted = false
      controller.abort()
    }
  }, [open, report, token])

  useEffect(() => {
    if (!open) return

    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [comments, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="report-thread-description"
        className="flex flex-col overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,680px)]"
      >
        <DialogTitle className="sr-only">
          Report Thread {report ? `#${report.id}` : ''}
        </DialogTitle>
        <DialogDescription id="report-thread-description" className="sr-only">
          Review the conversation for the selected incident report in a capped modal thread.
        </DialogDescription>

        <div className="border-b border-bleyd-accent/25 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.1em] text-white">
              Report Thread {report ? `#${report.id}` : ''}
            </p>
            {report ? (
              <Badge tone={statusTone(report.status)}>{statusLabel(report.status)}</Badge>
            ) : null}
            {report?.category ? <Badge tone="accent">{report.category}</Badge> : null}
          </div>
          <p className="mt-2 text-xs text-white/52">
            Follow the case thread here without expanding the report card inline.
          </p>
        </div>

        <div
          ref={scrollRef}
          className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
          style={{ maxHeight: '60vh', minHeight: '220px' }}
        >
          {isLoading ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-white/55">
              <Loader2 className="size-4 animate-spin" />
              Loading thread…
            </div>
          ) : error ? (
            <p className="text-center text-sm text-[#f2b36f]">{error}</p>
          ) : comments.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-white/45">
              <MessageSquareText className="size-7 text-white/28" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-white/60">No thread messages yet.</p>
                <p className="text-xs text-white/40">
                  Moderator responses and participant updates will appear here.
                </p>
              </div>
            </div>
          ) : (
            comments.map((comment) => {
              if (!report) return null

              const meta = resolveCommentMeta(comment, report, currentUserId)

              return (
                <div
                  key={comment.id}
                  className={cn('flex w-full', meta.isOwn ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-md border px-3 py-2',
                      meta.isOwn
                        ? 'border-bleyd-accent/55 bg-bleyd-accent/16 text-right'
                        : meta.isInternal
                          ? 'border-amber-400/35 bg-amber-400/10'
                          : 'border-white/10 bg-black/35',
                    )}
                  >
                    <div
                      className={cn(
                        'mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.08em]',
                        meta.isOwn ? 'justify-end' : 'justify-start',
                      )}
                    >
                      <span className="text-bleyd-accent/90">{meta.label}</span>
                      <span
                        className={cn(
                          'rounded-sm border px-1.5 py-0.5',
                          meta.isInternal
                            ? 'border-amber-400/35 bg-amber-400/10 text-amber-300'
                            : 'border-white/15 bg-white/6 text-white/58',
                        )}
                      >
                        {meta.roleLabel}
                      </span>
                    </div>
                    <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-white/88">
                      {comment.comment}
                    </p>
                    <p className="mt-1 text-[10px] text-white/38">{formatDateTime(comment.created_at)}</p>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
