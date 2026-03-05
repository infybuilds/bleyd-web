import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarClock, Check, Shield, UserCog, Users, X } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import {
  fetchBattleIncidentReports,
  fetchAdminOverview,
  fetchOrganizerGrantAccounts,
  fetchPendingOrganizerRequests,
  resolveIncidentReport,
  reviewOrganizerRequest,
  type AdminOverview,
  type IncidentReportItem,
  type OrganizerGrantItem,
  type OrganizerRequestItem,
} from '../features/admin/services/adminService'
import { cn } from '../utils/cn'

const defaultOverview: AdminOverview = {
  users_total: 0,
  tournaments_total: 0,
  organizer_requests_pending: 0,
  organizer_grants_active: 0,
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return 'N/A'
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed)
}

function formatDateOnly(value?: string | null) {
  if (!value) {
    return 'N/A'
  }

  const normalized = value.slice(0, 10)
  const parsed = new Date(`${normalized}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed)
}

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedSection = searchParams.get('section')
  const activeSection =
    requestedSection === 'reports' || requestedSection === 'organizers'
      ? requestedSection
      : 'requests'
  const [overview, setOverview] = useState<AdminOverview>(defaultOverview)
  const [requests, setRequests] = useState<OrganizerRequestItem[]>([])
  const [reports, setReports] = useState<IncidentReportItem[]>([])
  const [organizerGrants, setOrganizerGrants] = useState<OrganizerGrantItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [actioningRequestId, setActioningRequestId] = useState<number | null>(null)
  const [actioningReportId, setActioningReportId] = useState<number | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  async function loadAdminData() {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const [overviewData, requestData, reportData, organizerGrantData] = await Promise.all([
        fetchAdminOverview(),
        fetchPendingOrganizerRequests(),
        fetchBattleIncidentReports(),
        fetchOrganizerGrantAccounts(),
      ])

      setOverview(overviewData)
      setRequests(requestData)
      setReports(reportData)
      setOrganizerGrants(organizerGrantData)
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message)
      } else {
        setErrorMessage('Unable to load admin data.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadAdminData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleReview(requestId: number, status: 'approved' | 'declined') {
    if (actioningRequestId !== null) {
      return
    }

    setActioningRequestId(requestId)
    setFeedbackMessage(null)

    try {
      await reviewOrganizerRequest(requestId, status)

      setRequests((current) => current.filter((item) => item.id !== requestId))
      setOverview((current) => ({
        ...current,
        organizer_requests_pending: Math.max(0, current.organizer_requests_pending - 1),
        organizer_grants_active:
          status === 'approved'
            ? current.organizer_grants_active + 1
            : current.organizer_grants_active,
      }))
      setFeedbackMessage(
        status === 'approved'
          ? 'Organizer request approved.'
          : 'Organizer request declined.',
      )
    } catch (error) {
      if (error instanceof Error) {
        setFeedbackMessage(error.message)
      } else {
        setFeedbackMessage('Unable to submit review action.')
      }
    } finally {
      setActioningRequestId(null)
    }
  }

  async function handleReportDecision(reportId: number, decision: 'resolved' | 'rejected') {
    if (actioningReportId !== null) {
      return
    }

    setActioningReportId(reportId)
    setFeedbackMessage(null)

    try {
      const decisionLabel = decision === 'resolved' ? 'resolved' : 'rejected'
      await resolveIncidentReport(reportId, {
        decision,
        decision_note: `Incident ${decisionLabel} by admin panel review.`,
      })

      setReports((current) =>
        current.map((report) =>
          report.id === reportId
            ? {
                ...report,
                status: decision === 'resolved' ? 'resolved' : 'rejected',
              }
            : report,
        ),
      )
      setFeedbackMessage(
        decision === 'resolved'
          ? 'Incident report resolved.'
          : 'Incident report rejected.',
      )
    } catch (error) {
      if (error instanceof Error) {
        setFeedbackMessage(error.message)
      } else {
        setFeedbackMessage('Unable to submit report decision.')
      }
    } finally {
      setActioningReportId(null)
    }
  }

  function selectSection(section: 'requests' | 'reports' | 'organizers') {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('section', section)
    setSearchParams(nextParams, { replace: true })
  }

  const statCards = useMemo(
    () => [
      {
        label: 'Total Users',
        value: overview.users_total,
      },
      {
        label: 'Total Tournaments',
        value: overview.tournaments_total,
      },
      {
        label: 'Pending Organizer Requests',
        value: overview.organizer_requests_pending,
      },
      {
        label: 'Active Organizer Grants',
        value: overview.organizer_grants_active,
      },
    ],
    [overview],
  )

  return (
    <MainLayout>
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
          <SiteNavbar />

          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-white/8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Shield className="size-4 text-bleyd-accent" aria-hidden="true" />
                      <CardTitle className="text-sm sm:text-base">Admin Management</CardTitle>
                      <Badge tone="accent">Admin Only</Badge>
                    </div>
                    <p className="text-xs text-white/58">
                      Manage organizer requests and duel incident reports from one workspace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void loadAdminData()
                    }}
                    disabled={isLoading}
                    className="inline-flex h-9 items-center justify-center rounded-sm border border-bleyd-accent/40 bg-black/25 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Refresh
                  </button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-3">
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {statCards.map((card) => (
                    <CardInset key={card.label} className="border-bleyd-accent/18 bg-black/30">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/62">
                        {card.label}
                      </p>
                      <p className="mt-2 text-2xl font-semibold text-white">
                        {card.value.toLocaleString('en-US')}
                      </p>
                    </CardInset>
                  ))}
                </div>

                <div className="grid gap-3 lg:grid-cols-[14rem_minmax(0,1fr)]">
                  <div>
                    <CardInset className="border-white/10 bg-black/25 p-2">
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => selectSection('requests')}
                          className={cn(
                            'inline-flex h-9 w-full items-center justify-start rounded-sm border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition',
                            activeSection === 'requests'
                              ? 'border-bleyd-accent/40 bg-bleyd-accent/12 text-bleyd-accent'
                              : 'border-transparent bg-black/20 text-white/75 hover:border-white/12 hover:bg-white/7',
                          )}
                        >
                          Requests
                        </button>
                        <button
                          type="button"
                          onClick={() => selectSection('reports')}
                          className={cn(
                            'inline-flex h-9 w-full items-center justify-start rounded-sm border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition',
                            activeSection === 'reports'
                              ? 'border-bleyd-accent/40 bg-bleyd-accent/12 text-bleyd-accent'
                              : 'border-transparent bg-black/20 text-white/75 hover:border-white/12 hover:bg-white/7',
                          )}
                        >
                          Reports
                        </button>
                        <button
                          type="button"
                          onClick={() => selectSection('organizers')}
                          className={cn(
                            'inline-flex h-9 w-full items-center justify-start rounded-sm border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition',
                            activeSection === 'organizers'
                              ? 'border-bleyd-accent/40 bg-bleyd-accent/12 text-bleyd-accent'
                              : 'border-transparent bg-black/20 text-white/75 hover:border-white/12 hover:bg-white/7',
                          )}
                        >
                          Organizers
                        </button>
                      </div>
                    </CardInset>
                  </div>

                  <div>
                    {activeSection === 'requests' ? (
                      <CardInset className="border-white/10 bg-black/25 p-0">
                        <div className="border-b border-white/8 px-3 py-2.5 sm:px-4">
                          <div className="flex items-center gap-2">
                            <UserCog className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                              Organizer Requests
                            </h3>
                          </div>
                        </div>

                        {isLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading admin data...</div>
                        ) : errorMessage ? (
                          <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
                        ) : requests.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">
                            No pending organizer requests.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-white/8">
                              <thead>
                                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                  <th className="px-3 py-2.5 sm:px-4">Requester</th>
                                  <th className="px-3 py-2.5 sm:px-4">Email</th>
                                  <th className="px-3 py-2.5 sm:px-4">Submitted</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {requests.map((request) => (
                                  <tr key={request.id}>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      <div className="inline-flex items-center gap-2">
                                        <Users className="size-4 text-white/55" aria-hidden="true" />
                                        {request.requester_user?.username
                                          || request.requester_user?.name
                                          || `User #${request.requester_user_id}`}
                                      </div>
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {request.requester_user?.email || 'N/A'}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {formatDateTime(request.created_at)}
                                    </td>
                                    <td className="px-3 py-3 sm:px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            void handleReview(request.id, 'approved')
                                          }}
                                          disabled={actioningRequestId === request.id}
                                          className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          <Check className="size-3.5" aria-hidden="true" />
                                          Approve
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            void handleReview(request.id, 'declined')
                                          }}
                                          disabled={actioningRequestId === request.id}
                                          className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/20 bg-black/20 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          <X className="size-3.5" aria-hidden="true" />
                                          Decline
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </CardInset>
                    ) : activeSection === 'reports' ? (
                      <CardInset className="border-white/10 bg-black/25 p-0">
                        <div className="border-b border-white/8 px-3 py-2.5 sm:px-4">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                              Duel Incident Reports
                            </h3>
                          </div>
                        </div>

                        {isLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading report queue...</div>
                        ) : errorMessage ? (
                          <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
                        ) : reports.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">No duel incident reports.</div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-white/8">
                              <thead>
                                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                  <th className="px-3 py-2.5 sm:px-4">Reported User</th>
                                  <th className="px-3 py-2.5 sm:px-4">Reporter</th>
                                  <th className="px-3 py-2.5 sm:px-4">Status</th>
                                  <th className="px-3 py-2.5 sm:px-4">Severity</th>
                                  <th className="px-3 py-2.5 sm:px-4">Created</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {reports.map((report) => (
                                  <tr key={report.id}>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      {report.reported_user?.username
                                        || report.reported_user?.name
                                        || `User #${report.reported_user_id ?? 'N/A'}`}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {report.reporter_user?.username
                                        || report.reporter_user?.name
                                        || (report.reporter_is_anonymous ? 'Anonymous' : `User #${report.reporter_user_id ?? 'N/A'}`)}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 capitalize sm:px-4">
                                      {report.status.replace('_', ' ')}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 capitalize sm:px-4">
                                      {report.severity}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {formatDateTime(report.created_at)}
                                    </td>
                                    <td className="px-3 py-3 sm:px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        {report.status === 'open' || report.status === 'under_review' ? (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                void handleReportDecision(report.id, 'resolved')
                                              }}
                                              disabled={actioningReportId === report.id}
                                              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                              Resolve
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                void handleReportDecision(report.id, 'rejected')
                                              }}
                                              disabled={actioningReportId === report.id}
                                              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/20 bg-black/20 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                              Reject
                                            </button>
                                          </>
                                        ) : (
                                          <span className="text-xs text-white/50">No action</span>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </CardInset>
                    ) : (
                      <CardInset className="border-white/10 bg-black/25 p-0">
                        <div className="border-b border-white/8 px-3 py-2.5 sm:px-4">
                          <div className="flex items-center gap-2">
                            <CalendarClock className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                              Organizer Accounts
                            </h3>
                          </div>
                        </div>

                        {isLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading organizer accounts...</div>
                        ) : errorMessage ? (
                          <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
                        ) : organizerGrants.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">No active organizer grants.</div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-white/8">
                              <thead>
                                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                  <th className="px-3 py-2.5 sm:px-4">Organizer</th>
                                  <th className="px-3 py-2.5 sm:px-4">Email</th>
                                  <th className="px-3 py-2.5 sm:px-4">Status</th>
                                  <th className="px-3 py-2.5 sm:px-4">Valid Until</th>
                                  <th className="px-3 py-2.5 sm:px-4">Last Renewed</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {organizerGrants.map((grant) => (
                                  <tr key={grant.id}>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      {grant.user?.username || grant.user?.name || `User #${grant.user_id}`}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {grant.user?.email || 'N/A'}
                                    </td>
                                    <td className="px-3 py-3 text-sm sm:px-4">
                                      <span className={cn(
                                        'inline-flex rounded-sm border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em]',
                                        grant.is_active_now
                                          ? 'border-bleyd-accent/50 bg-bleyd-accent/12 text-bleyd-accent'
                                          : 'border-white/20 bg-white/8 text-white/70',
                                      )}>
                                        {grant.is_active_now ? 'Active' : grant.status}
                                      </span>
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {formatDateOnly(grant.valid_until)}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {formatDateTime(grant.last_renewed_at)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </CardInset>
                    )}
                    <p className="mt-2 text-xs text-white/55">
                      Need deeper audit data? Use the related admin API endpoints.
                    </p>
                  </div>
                </div>

                {feedbackMessage ? (
                  <p
                    className={cn(
                      'text-xs',
                      feedbackMessage.toLowerCase().includes('unable')
                        ? 'text-[#f2b36f]'
                        : 'text-bleyd-accent',
                    )}
                  >
                    {feedbackMessage}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </MainLayout>
  )
}

export default AdminPage
