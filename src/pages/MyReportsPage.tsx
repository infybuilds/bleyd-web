import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import {
  admitReport,
  appealReport,
  fetchMyReports,
  fetchReportComments,
} from '../features/incidents/services/incidentsService'
import { getAccountOwnerUserId } from '../features/auth/policies/authPolicy'
import type { ReportCommentResource, ReportResource } from '../features/incidents/types/incidents'
import { useAppSelector } from '../store/hooks'
import { cn } from '../utils/cn'

// ─── helpers ────────────────────────────────────────────────────────────────

const ACTIONABLE_STATUSES: ReadonlyArray<ReportResource['status']> = ['open', 'under_review']

function formatDate(value: string | null) {
  if (!value) return 'Unknown date'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d)
}

function formatTimeAgo(value: string | null) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const diffMs = Date.now() - d.getTime()
  const mins = Math.max(1, Math.round(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.round(hrs / 24)}d ago`
}

function truncate(text: string | null, max: number) {
  if (!text) return ''
  return text.length > max ? text.slice(0, max) + '…' : text
}

function severityTone(severity: string | null): 'accent' | 'muted' | 'warning' {
  if (!severity) return 'muted'
  const s = severity.toLowerCase()
  if (s === 'high' || s === 'critical') return 'warning'
  if (s === 'medium') return 'accent'
  return 'muted'
}

const SUCCESS_MESSAGE = 'Your message has been sent and will be reviewed by our admins.'

// ─── Admit dialog ────────────────────────────────────────────────────────────

type AdmitDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
}

function AdmitDialog({ open, onOpenChange, onConfirm }: AdmitDialogProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleCancel() {
    if (loading) return
    setError(null)
    onOpenChange(false)
  }

  async function handleConfirm() {
    setLoading(true)
    setError(null)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!loading) { setError(null); onOpenChange(next) } }}>
      <DialogContent aria-describedby={undefined} className="max-w-md">
        <DialogHeader>
          <DialogTitle>Admit Report</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-white/70">
          Are you sure you want to admit this report? This action cannot be undone.
        </p>
        {error && (
          <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={handleCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="default"
            size="sm"
            className="border-red-500/60 bg-red-600/80 text-white shadow-none hover:bg-red-600 disabled:bg-red-600/30"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            Admit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Appeal dialog ───────────────────────────────────────────────────────────

type AppealDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (message: string) => Promise<void>
}

function AppealDialog({ open, onOpenChange, onConfirm }: AppealDialogProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleOpenChange(next: boolean) {
    if (loading) return
    if (!next) {
      // Reset on close
      setStep(1)
      setMessage('')
      setError(null)
    }
    onOpenChange(next)
  }

  function handleContinue() {
    if (message.trim().length < 3) return
    setError(null)
    setStep(2)
  }

  function handleReturn() {
    setError(null)
    setStep(1)
  }

  async function handleConfirm() {
    setLoading(true)
    setError(null)
    try {
      await onConfirm(message.trim())
      handleOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const canContinue = message.trim().length >= 3

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-md">
        {step === 1 ? (
          <>
            <DialogHeader>
              <DialogTitle>Appeal Report</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="appeal-message"
                className="text-sm font-medium text-white/80"
              >
                Your message to the admins
              </label>
              <textarea
                id="appeal-message"
                rows={5}
                placeholder="Explain your side of the story…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={cn(
                  'w-full resize-none rounded-md border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/30',
                  'focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/40',
                )}
              />
            </div>
            <DialogFooter>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleOpenChange(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={handleContinue}
                disabled={!canContinue}
              >
                Continue
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Confirm Your Appeal</DialogTitle>
            </DialogHeader>
            <blockquote className="rounded-md border border-white/10 bg-black/30 px-4 py-3 text-sm italic text-white/80">
              {message}
            </blockquote>
            <p className="text-sm text-white/60">
              Please confirm your message is correct and final.
            </p>
            {error && (
              <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReturn}
                disabled={loading}
              >
                Return
              </Button>
              <Button
                variant="default"
                size="sm"
                className="border-bleyd-accent/60 bg-bleyd-accent/20 text-bleyd-accent hover:bg-bleyd-accent/30 disabled:opacity-50"
                onClick={handleConfirm}
                disabled={loading || message.trim().length < 3}
              >
                {loading ? <Loader2 className="size-4 animate-spin" /> : null}
                Confirm
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ─── Report row ───────────────────────────────────────────────────────────────

type ReportRowMode = 'reported' | 'filed'

type ReportRowProps = {
  report: ReportResource
  mode: ReportRowMode
  token: string
  onAdmit: (id: number) => void
  onAppeal: (id: number) => void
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

function ReportRow({ report, mode, token, onAdmit, onAppeal }: ReportRowProps) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comments, setComments] = useState<ReportCommentResource[] | null>(null)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState<string | null>(null)
  const fetchedRef = useRef(false)

  const [admitOpen, setAdmitOpen] = useState(false)
  const [appealOpen, setAppealOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  async function toggleComments() {
    const next = !commentsOpen
    setCommentsOpen(next)

    if (next && !fetchedRef.current) {
      fetchedRef.current = true
      setCommentsLoading(true)
      setCommentsError(null)
      try {
        const result = await fetchReportComments(report.id, token)
        setComments(result)
      } catch (err) {
        setCommentsError(err instanceof Error ? err.message : 'Failed to load messages.')
        fetchedRef.current = false
      } finally {
        setCommentsLoading(false)
      }
    }
  }

  async function handleAdmitConfirm() {
    await admitReport(report.id, token)
    setSuccessMessage(SUCCESS_MESSAGE)
    setTimeout(() => onAdmit(report.id), 1800)
  }

  async function handleAppealConfirm(message: string) {
    await appealReport(report.id, token, { message })
    setSuccessMessage(SUCCESS_MESSAGE)
    setTimeout(() => onAppeal(report.id), 1800)
  }

  const commentCount = comments?.length ?? 0
  const toggleLabel = commentsOpen
    ? `Hide messages`
    : `View messages${comments !== null ? ` (${commentCount})` : ''}`

  return (
    <div className="flex flex-col gap-3 rounded-md border border-white/8 bg-black/20 p-3 sm:p-4">
      {/* Row header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone(report.status)}>{statusLabel(report.status)}</Badge>
          {report.category && (
            <Badge tone="accent">{report.category}</Badge>
          )}
          {report.severity && (
            <Badge tone={severityTone(report.severity)}>{report.severity}</Badge>
          )}
        </div>
        <span className="text-xs text-white/40">{formatDate(report.created_at)}</span>
      </div>

      {/* Details */}
      {report.details && (
        <p
          className="text-sm text-white/70"
          title={report.details}
        >
          {truncate(report.details, 100)}
        </p>
      )}

      {/* Success message */}
      {successMessage && (
        <p aria-live="polite" className="rounded-md border border-bleyd-accent/30 bg-bleyd-accent/10 px-3 py-2 text-sm text-bleyd-accent">
          {successMessage}
        </p>
      )}

      {/* Actions */}
      {!successMessage && mode === 'reported' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAdmitOpen(true)}
          >
            Admit
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => setAppealOpen(true)}
          >
            Appeal
          </Button>
          <button
            type="button"
            onClick={toggleComments}
            className="inline-flex items-center gap-1 text-xs text-white/50 transition hover:text-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50 sm:ml-auto"
          >
            {toggleLabel}
            {commentsOpen ? (
              <ChevronUp className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </button>
        </div>
      )}

      {!successMessage && mode === 'filed' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="text-sm text-white/55">
            You filed this report. Moderator updates and replies stay visible in the message thread.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="sm:ml-auto"
            onClick={toggleComments}
          >
            {toggleLabel}
            {commentsOpen ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      )}

      {/* Comments section */}
      {commentsOpen && (
        <div className="mt-1 flex flex-col gap-2 border-t border-white/8 pt-3">
          {commentsLoading && (
            <div className="flex items-center gap-2 text-sm text-white/40">
              <Loader2 className="size-3.5 animate-spin" />
              Loading messages…
            </div>
          )}
          {commentsError && (
            <p className="text-sm text-red-300">{commentsError}</p>
          )}
          {!commentsLoading && !commentsError && comments !== null && comments.length === 0 && (
            <p className="text-sm text-white/40">No messages yet.</p>
          )}
          {!commentsLoading && comments && comments.length > 0 && (
            <ul className="flex flex-col gap-2">
              {comments.map((c) => {
                const authorName =
                  c.author_user?.blader_name ??
                  'Admin'
                return (
                  <li
                    key={c.id}
                    className="rounded-md border border-white/8 bg-black/20 px-3 py-2"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white/70">
                        {authorName}
                      </span>
                      <span className="text-[10px] text-white/35">
                        {formatTimeAgo(c.created_at)}
                      </span>
                    </div>
                    <p className="text-sm text-white/60">{c.comment}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      <AdmitDialog
        open={admitOpen}
        onOpenChange={setAdmitOpen}
        onConfirm={handleAdmitConfirm}
      />
      <AppealDialog
        open={appealOpen}
        onOpenChange={setAppealOpen}
        onConfirm={handleAppealConfirm}
      />
    </div>
  )
}

type ReportSectionProps = {
  title: string
  description: string
  emptyMessage: string
  reports: ReportResource[]
  mode: ReportRowMode
  token: string
  onAdmit: (id: number) => void
  onAppeal: (id: number) => void
}

function ReportSection({
  title,
  description,
  emptyMessage,
  reports,
  mode,
  token,
  onAdmit,
  onAppeal,
}: ReportSectionProps) {
  return (
    <section className="space-y-3 rounded-xl border border-white/8 bg-black/15 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <p className="text-sm text-white/55">{description}</p>
        </div>
        <Badge tone={reports.length > 0 ? 'accent' : 'muted'}>{reports.length}</Badge>
      </div>

      {reports.length === 0 ? (
        <p className="rounded-md border border-white/8 bg-black/20 px-3 py-4 text-sm text-white/45">
          {emptyMessage}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((report) => (
            <li key={report.id}>
              <ReportRow
                report={report}
                mode={mode}
                token={token}
                onAdmit={onAdmit}
                onAppeal={onAppeal}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export function MyReportsPage() {
  const authSession = useAppSelector((state) => state.auth)
  const { token } = authSession
  const accountOwnerUserId = getAccountOwnerUserId(authSession)

  const [reports, setReports] = useState<ReportResource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const all = await fetchMyReports(token, controller.signal)
        const actionable = all.filter(
          (r) =>
            ACTIONABLE_STATUSES.includes(r.status) &&
            (r.reported_user_id === accountOwnerUserId ||
              r.reporter_user_id === accountOwnerUserId),
        )
        setReports(actionable)
      } catch (err) {
        if ((err as { name?: string }).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Failed to load reports.')
        }
      } finally {
        setLoading(false)
      }
    }

    void load()

    return () => controller.abort()
  }, [accountOwnerUserId, token])

  function removeReport(id: number) {
    setReports((prev) => prev.filter((r) => r.id !== id))
  }

  const reportsAgainstYou = reports.filter(
    (report) =>
      report.reported_user_id === accountOwnerUserId &&
      ACTIONABLE_STATUSES.includes(report.status),
  )
  const reportsYouFiled = reports.filter(
    (report) =>
      report.reporter_user_id === accountOwnerUserId &&
      ACTIONABLE_STATUSES.includes(report.status),
  )
  const hasVisibleReports = reportsAgainstYou.length > 0 || reportsYouFiled.length > 0

  return (
    <MainLayout>
      <SiteNavbar sticky />
      <div className="bleyd-page-shell bleyd-page-shell--loose">
        <Card>
          <CardHeader>
            <CardTitle>My Reports</CardTitle>
            <p className="text-sm text-white/55">
              Track unresolved reports that need your response and reports you already filed that are still under moderator review.
            </p>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="flex items-center gap-2 py-6 text-sm text-white/40">
                <Loader2 className="size-4 animate-spin" />
                Loading reports…
              </div>
            )}

            {!loading && error && (
              <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}

            {!loading && !error && !hasVisibleReports && (
              <p className="py-6 text-center text-sm text-white/40">
                No active reports found.
              </p>
            )}

            {!loading && !error && hasVisibleReports && (
              <div className="grid gap-4 xl:grid-cols-2">
                <ReportSection
                  title="Unresolved Reports Against You"
                  description="These reports still need your response or acknowledgement."
                  emptyMessage="No unresolved reports are currently open against you."
                  reports={reportsAgainstYou}
                  mode="reported"
                  token={token ?? ''}
                  onAdmit={removeReport}
                  onAppeal={removeReport}
                />
                <ReportSection
                  title="Unresolved Reports You Filed"
                  description="These are the reports you submitted that are still open or under review."
                  emptyMessage="You do not have unresolved reports awaiting moderator follow-up."
                  reports={reportsYouFiled}
                  mode="filed"
                  token={token ?? ''}
                  onAdmit={removeReport}
                  onAppeal={removeReport}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  )
}
