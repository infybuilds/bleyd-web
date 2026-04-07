import { useEffect, useState } from 'react'
import { Loader2, MessageSquare } from 'lucide-react'

import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { MainLayout } from '../components/layouts/MainLayout'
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
} from '../features/incidents/services/incidentsService'
import { ReportThreadDialog } from '../features/incidents/components/ReportThreadDialog'
import { getAccountOwnerUserId } from '../features/auth/policies/authPolicy'
import type { ReportResource } from '../features/incidents/types/incidents'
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

const APPEAL_SUCCESS_MESSAGE = 'Appeal submitted. Follow moderator updates in the thread.'
const ADMIT_SUCCESS_MESSAGE = 'Report admitted. Closing this report…'
const DUEL_ADMIT_SUCCESS_MESSAGE = 'Report admitted. You conceded the duel. Closing this report…'

function isDuelDisputeReport(report: Pick<ReportResource, 'source_type' | 'category'>) {
  return report.source_type === 'battle' && report.category === 'duel_dispute'
}

// ─── Admit dialog ────────────────────────────────────────────────────────────

type AdmitDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => Promise<void>
  isDuelDispute: boolean
}

function AdmitDialog({ open, onOpenChange, onConfirm, isDuelDispute }: AdmitDialogProps) {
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
          {isDuelDispute
            ? 'Are you sure you want to admit this report? This will concede the duel to the reporter and cannot be undone.'
            : 'Are you sure you want to admit this report? This action cannot be undone.'}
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
            {isDuelDispute ? 'Admit and Concede' : 'Admit'}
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
  currentUserId: number | null
  onAdmit: (id: number) => void
  onAppeal: (report: ReportResource) => void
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

function ReportRow({ report, mode, token, currentUserId, onAdmit, onAppeal }: ReportRowProps) {
  const [admitOpen, setAdmitOpen] = useState(false)
  const [appealOpen, setAppealOpen] = useState(false)
  const [threadOpen, setThreadOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const isDuelDispute = isDuelDisputeReport(report)

  async function handleAdmitConfirm() {
    await admitReport(report.id, token)
    setSuccessMessage(isDuelDispute ? DUEL_ADMIT_SUCCESS_MESSAGE : ADMIT_SUCCESS_MESSAGE)
    setTimeout(() => onAdmit(report.id), 1800)
  }

  async function handleAppealConfirm(message: string) {
    const updatedReport = await appealReport(report.id, token, { message })
    setSuccessMessage(APPEAL_SUCCESS_MESSAGE)
    onAppeal(updatedReport)
  }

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

      {mode === 'reported' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {report.status === 'open' ? (
            <>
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
            </>
          ) : (
            <>
              <p className="text-sm text-white/55">
                This report is already under review. Keep the thread open for moderator updates.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAdmitOpen(true)}
              >
                Admit
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="sm:ml-auto"
            onClick={() => setThreadOpen(true)}
          >
            <MessageSquare className="size-3.5" aria-hidden="true" />
            Open Thread
          </Button>
        </div>
      )}

      {mode === 'filed' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="text-sm text-white/55">
            You filed this report. Moderator updates and replies stay visible in the message thread.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="sm:ml-auto"
            onClick={() => setThreadOpen(true)}
          >
            <MessageSquare className="size-3.5" aria-hidden="true" />
            Open Thread
          </Button>
        </div>
      )}

      <AdmitDialog
        open={admitOpen}
        onOpenChange={setAdmitOpen}
        onConfirm={handleAdmitConfirm}
        isDuelDispute={isDuelDispute}
      />
      <AppealDialog
        open={appealOpen}
        onOpenChange={setAppealOpen}
        onConfirm={handleAppealConfirm}
      />
      <ReportThreadDialog
        open={threadOpen}
        onOpenChange={setThreadOpen}
        report={report}
        token={token}
        currentUserId={currentUserId}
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
  currentUserId: number | null
  onAdmit: (id: number) => void
  onAppeal: (report: ReportResource) => void
}

function ReportSection({
  title,
  description,
  emptyMessage,
  reports,
  mode,
  token,
  currentUserId,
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
                currentUserId={currentUserId}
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

  function updateReport(updatedReport: ReportResource) {
    setReports((prev) => prev.map((report) => (
      report.id === updatedReport.id ? updatedReport : report
    )))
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
      <AuthenticatedPageShell variant="loose" navbarSticky>
        <Card className="mt-3">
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
                  currentUserId={accountOwnerUserId}
                  onAdmit={removeReport}
                  onAppeal={updateReport}
                />
                <ReportSection
                  title="Unresolved Reports You Filed"
                  description="These are the reports you submitted that are still open or under review."
                  emptyMessage="You do not have unresolved reports awaiting moderator follow-up."
                  reports={reportsYouFiled}
                  mode="filed"
                  token={token ?? ''}
                  currentUserId={accountOwnerUserId}
                  onAdmit={removeReport}
                  onAppeal={updateReport}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </AuthenticatedPageShell>
    </MainLayout>
  )
}
