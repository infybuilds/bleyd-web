import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, Baby, Ban, CalendarClock, Check, Eye, MessageSquare, Pencil, Search, Shield, ShieldCheck, Swords, Trophy, UserCog, Users, X } from 'lucide-react'

import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { AdminPlayerRestrictionDialog } from '../features/admin/components/AdminPlayerRestrictionDialog'
import { useRequestImagePreview } from '../features/admin/hooks/useRequestImagePreview'
import {
  fetchAdminUsers,
  fetchBattleIncidentReports,
  fetchAdminOverview,
  fetchAdminPlayers,
  fetchAdminRankingBoards,
  fetchOrganizerGrantAccounts,
  fetchPendingOrganizerRequests,
  fetchReportComments,
  liftAdminPlayerRestriction,
  reactivateOrganizerGrant,
  resolveIncidentReport,
  restrictAdminPlayer,
  revokeOrganizerGrant,
  reviewOrganizerRequest,
  updateAdminPlayer,
  type AdminOverview,
  type AdminRestrictionDuration,
  type AdminUserItem,
  type AdminUserRestriction,
  type IncidentReportComment,
  type IncidentReportItem,
  type OrganizerGrantItem,
  type OrganizerRequestItem,
  type PlayerItem,
  type RankingBoardItem,
} from '../features/admin/services/adminService'
import {
  applyRestrictionToPlayer,
  applyRestrictionToUser,
  isPlayerRestricted,
} from '../features/admin/utils/playerRestriction'
import { getAccountOwnerUserId } from '../features/auth/policies/authPolicy'
import { routePaths } from '../routes/route-paths'
import { AppealChatModal } from '../features/home/components/AppealChatModal'
import { useAppSelector } from '../store/hooks'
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

export type AdminSection = 'requests' | 'reports' | 'organizers' | 'players'

type AdminPanelContentProps = {
  section: AdminSection
}

export function AdminPanelContent({ section: activeSection }: AdminPanelContentProps) {
  const authSession = useAppSelector((state) => state.auth)
  const accountOwnerUserId = getAccountOwnerUserId(authSession)
  const [overview, setOverview] = useState<AdminOverview>(defaultOverview)
  const [requests, setRequests] = useState<OrganizerRequestItem[]>([])
  const [reports, setReports] = useState<IncidentReportItem[]>([])
  const [organizerGrants, setOrganizerGrants] = useState<OrganizerGrantItem[]>([])
  const [actioningGrantId, setActioningGrantId] = useState<number | null>(null)
  const idPreview = useRequestImagePreview()
  const [rankingBoards, setRankingBoards] = useState<RankingBoardItem[]>([])
  const [selectedBoardId, setSelectedBoardId] = useState<number | null>(null)
  const [players, setPlayers] = useState<PlayerItem[]>([])
  const [rankingSearch, setRankingSearch] = useState('')
  const [directoryUsers, setDirectoryUsers] = useState<AdminUserItem[]>([])
  const [directoryTotal, setDirectoryTotal] = useState(0)
  const [directorySearch, setDirectorySearch] = useState('')
  const [isDirectoryLoading, setIsDirectoryLoading] = useState(false)
  const [editTargetPlayer, setEditTargetPlayer] = useState<PlayerItem | null>(null)
  const [editPoints, setEditPoints] = useState('')
  const [isEditingPlayer, setIsEditingPlayer] = useState(false)
  const [editErrorMessage, setEditErrorMessage] = useState<string | null>(null)
  const [restrictionSubject, setRestrictionSubject] = useState<{ userId: number; label: string } | null>(null)
  const [restrictionDuration, setRestrictionDuration] = useState<AdminRestrictionDuration>('1_day')
  const [restrictionReason, setRestrictionReason] = useState('')
  const [isApplyingRestriction, setIsApplyingRestriction] = useState(false)
  const [restrictionErrorMessage, setRestrictionErrorMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isBoardLoading, setIsBoardLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [actioningRequestId, setActioningRequestId] = useState<number | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  // Decision dialog state
  const [decisionTargetReport, setDecisionTargetReport] = useState<IncidentReportItem | null>(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [decisionPenaltyPoints, setDecisionPenaltyPoints] = useState('')
  const [decisionSeverity, setDecisionSeverity] = useState('')
  const [decisionAction, setDecisionAction] = useState<'resolved' | 'rejected' | null>(null)
  const [decisionPenaltyTarget, setDecisionPenaltyTarget] = useState<'reported_player' | 'reporter'>('reported_player')
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false)
  const [decisionErrorMessage, setDecisionErrorMessage] = useState<string | null>(null)

  // FE-02: Status filter state
  const [reportStatusFilter, setReportStatusFilter] = useState<'actionable' | 'open' | 'under_review' | 'resolved' | 'rejected' | 'closed' | 'all'>('actionable')

  // FE-07: Comments state
  const [reportComments, setReportComments] = useState<Record<number, IncidentReportComment[]>>({})
  const [loadingCommentIds, setLoadingCommentIds] = useState<Set<number>>(new Set())
  const [expandedReportId, setExpandedReportId] = useState<number | null>(null)

  // FE-01: AppealChatModal state — chat still accessible from report rows
  const [isAppealChatOpen, setIsAppealChatOpen] = useState(false)
  const [appealChatReportId, setAppealChatReportId] = useState<number | null>(null)

  async function loadAdminData() {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const [overviewData, requestData, reportData, organizerGrantData, boardsData, directoryData] =
        await Promise.all([
          fetchAdminOverview(),
          fetchPendingOrganizerRequests(),
          fetchBattleIncidentReports(),
          fetchOrganizerGrantAccounts(),
          fetchAdminRankingBoards(),
          fetchAdminUsers(),
        ])

      setOverview(overviewData)
      setRequests(requestData)
      setReports(reportData)
      setOrganizerGrants(organizerGrantData)
      setRankingBoards(boardsData)
      setDirectoryUsers(directoryData.users)
      setDirectoryTotal(directoryData.total)

      const firstBoard = boardsData[0]
      if (firstBoard) {
        setSelectedBoardId(firstBoard.id)
        const playerData = await fetchAdminPlayers(firstBoard.id)
        setPlayers(playerData)
      }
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
  }, [])

  // Debounced directory search. Skips the first run since loadAdminData already
  // fetches the unfiltered directory on mount.
  const didMountDirectorySearch = useRef(false)
  useEffect(() => {
    if (!didMountDirectorySearch.current) {
      didMountDirectorySearch.current = true
      return
    }

    const handle = window.setTimeout(() => {
      void loadDirectory(directorySearch)
    }, 300)

    return () => {
      window.clearTimeout(handle)
    }
  }, [directorySearch])

  // Debounced ranking-scores search. Skips the first run since the initial
  // board load already fetches the unfiltered leaderboard on mount. The active
  // board is read from a ref so board switches (handled by handleBoardChange)
  // don't re-trigger this effect or force it into the dependency array.
  const selectedBoardIdRef = useRef(selectedBoardId)
  selectedBoardIdRef.current = selectedBoardId
  const didMountRankingSearch = useRef(false)
  useEffect(() => {
    if (!didMountRankingSearch.current) {
      didMountRankingSearch.current = true
      return
    }

    const boardId = selectedBoardIdRef.current
    if (boardId === null) {
      return
    }

    const handle = window.setTimeout(() => {
      setIsBoardLoading(true)
      fetchAdminPlayers(boardId, rankingSearch)
        .then((playerData) => setPlayers(playerData))
        .catch((error) =>
          setFeedbackMessage(error instanceof Error ? error.message : 'Unable to load players.'),
        )
        .finally(() => setIsBoardLoading(false))
    }, 300)

    return () => {
      window.clearTimeout(handle)
    }
  }, [rankingSearch])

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

  async function handleGrantAction(grantId: number, action: 'revoke' | 'reactivate') {
    if (actioningGrantId !== null) {
      return
    }

    setActioningGrantId(grantId)
    setFeedbackMessage(null)

    try {
      const updated =
        action === 'revoke'
          ? await revokeOrganizerGrant(grantId)
          : await reactivateOrganizerGrant(grantId)

      setOrganizerGrants((current) =>
        current.map((grant) => (grant.id === updated.id ? updated : grant)),
      )
      setFeedbackMessage(
        action === 'revoke'
          ? 'Organizer grant revoked.'
          : 'Organizer grant reactivated.',
      )
    } catch (error) {
      setFeedbackMessage(
        error instanceof Error ? error.message : 'Unable to update organizer grant.',
      )
    } finally {
      setActioningGrantId(null)
    }
  }

  function openDecisionDialog(report: IncidentReportItem, action: 'resolved' | 'rejected') {
    setDecisionTargetReport(report)
    setDecisionAction(action)
    setDecisionNote('')
    setDecisionPenaltyPoints('')
    setDecisionSeverity(report.severity ?? '')
    setDecisionErrorMessage(null)
  }

  async function handleSubmitDecision() {
    if (!decisionTargetReport || !decisionAction || isSubmittingDecision) return

    if (decisionNote.trim().length < 3) {
      setDecisionErrorMessage('Decision note must be at least 3 characters.')
      return
    }

    setIsSubmittingDecision(true)
    setDecisionErrorMessage(null)

    try {
      const payload: Parameters<typeof resolveIncidentReport>[1] = {
        decision: decisionAction,
        decision_note: decisionNote.trim(),
      }

      if (decisionSeverity) {
        payload.severity = decisionSeverity as 'low' | 'medium' | 'high' | 'critical'
      }

      const parsedPoints = parseFloat(decisionPenaltyPoints)
      if (
        decisionAction === 'resolved' &&
        decisionPenaltyPoints.trim() !== '' &&
        !Number.isNaN(parsedPoints)
      ) {
        payload.penalty_target = decisionPenaltyTarget
        if (decisionPenaltyTarget === 'reporter') {
          payload.reporter_penalty_points = parsedPoints
        } else {
          payload.penalty_points = parsedPoints
        }
      }

      await resolveIncidentReport(decisionTargetReport.id, payload)

      setReports((current) =>
        current.map((r) =>
          r.id === decisionTargetReport.id ? { ...r, status: decisionAction } : r,
        ),
      )
      setFeedbackMessage(
        decisionAction === 'resolved'
          ? 'Incident report resolved.'
          : 'Incident report rejected.',
      )
      setDecisionTargetReport(null)
      setDecisionAction(null)
      setDecisionNote('')
      setDecisionPenaltyPoints('')
      setDecisionSeverity('')
      setDecisionPenaltyTarget('reported_player')
    } catch (error) {
      setDecisionErrorMessage(
        error instanceof Error ? error.message : 'Unable to submit report decision.',
      )
    } finally {
      setIsSubmittingDecision(false)
    }
  }

  async function handleToggleComments(reportId: number) {
    if (expandedReportId === reportId) {
      setExpandedReportId(null)
      return
    }

    if (reportComments[reportId] !== undefined) {
      setExpandedReportId(reportId)
      return
    }

    setLoadingCommentIds((prev) => new Set(prev).add(reportId))
    setExpandedReportId(reportId)

    try {
      const comments = await fetchReportComments(reportId)
      setReportComments((prev) => ({ ...prev, [reportId]: comments }))
    } catch {
      setReportComments((prev) => ({ ...prev, [reportId]: [] }))
    } finally {
      setLoadingCommentIds((prev) => {
        const next = new Set(prev)
        next.delete(reportId)
        return next
      })
    }
  }

  async function handleBoardChange(boardId: number) {
    setSelectedBoardId(boardId)
    setIsBoardLoading(true)
    try {
      const playerData = await fetchAdminPlayers(boardId, rankingSearch)
      setPlayers(playerData)
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to load players.')
    } finally {
      setIsBoardLoading(false)
    }
  }

  async function handleEditPlayer() {
    if (!editTargetPlayer || isEditingPlayer) return
    const parsed = parseFloat(editPoints)
    if (Number.isNaN(parsed) || parsed < 0) {
      setEditErrorMessage('Enter a valid points value.')
      return
    }

    setIsEditingPlayer(true)
    setEditErrorMessage(null)

    try {
      const updated = await updateAdminPlayer(editTargetPlayer.id, parsed)
      setPlayers((current) =>
        current.map((p) => (p.id === editTargetPlayer.id ? { ...p, ...updated } : p)),
      )
      setEditTargetPlayer(null)
      setEditPoints('')
    } catch (error) {
      setEditErrorMessage(error instanceof Error ? error.message : 'Unable to update player.')
    } finally {
      setIsEditingPlayer(false)
    }
  }

  async function loadDirectory(search: string) {
    setIsDirectoryLoading(true)
    try {
      const result = await fetchAdminUsers({ search })
      setDirectoryUsers(result.users)
      setDirectoryTotal(result.total)
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to load users.')
    } finally {
      setIsDirectoryLoading(false)
    }
  }

  function resetRestrictionDialog() {
    setRestrictionSubject(null)
    setRestrictionDuration('1_day')
    setRestrictionReason('')
    setRestrictionErrorMessage(null)
  }

  function openRestrictionDialog(userId: number, label: string) {
    setRestrictionErrorMessage(null)
    setRestrictionReason('')
    setRestrictionDuration('1_day')
    setRestrictionSubject({ userId, label })
  }

  /** Reflect an updated restriction in both the leaderboard rows and the directory rows. */
  function syncRestriction(userId: number, restriction: AdminUserRestriction) {
    setPlayers((current) =>
      current.map((p) => (p.user_id === userId ? applyRestrictionToPlayer(p, restriction) : p)),
    )
    setDirectoryUsers((current) =>
      current.map((u) => (u.id === userId ? applyRestrictionToUser(u, restriction) : u)),
    )
  }

  async function handleRestrictSubject() {
    if (!restrictionSubject || isApplyingRestriction) return

    setIsApplyingRestriction(true)
    setRestrictionErrorMessage(null)

    try {
      const restriction = await restrictAdminPlayer(
        restrictionSubject.userId,
        restrictionDuration,
        restrictionReason || undefined,
      )
      syncRestriction(restrictionSubject.userId, restriction)
      resetRestrictionDialog()
    } catch (error) {
      setRestrictionErrorMessage(error instanceof Error ? error.message : 'Unable to restrict account.')
    } finally {
      setIsApplyingRestriction(false)
    }
  }

  async function handleLiftRestriction(userId: number) {
    if (!userId) return
    try {
      const restriction = await liftAdminPlayerRestriction(userId)
      syncRestriction(userId, restriction)
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to lift restriction.')
    }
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
      {
        label: 'Open Reports',
        value: reports.filter((r) => r.status === 'open' || r.status === 'under_review').length,
      },
    ],
    [overview, reports],
  )

  const filteredReports = useMemo(() => {
    if (reportStatusFilter === 'actionable') {
      return reports.filter((r) => r.status === 'open' || r.status === 'under_review')
    }
    if (reportStatusFilter === 'open') {
      return reports.filter((r) => r.status === 'open')
    }
    if (reportStatusFilter === 'under_review') {
      return reports.filter((r) => r.status === 'under_review')
    }
    if (reportStatusFilter === 'resolved') {
      return reports.filter((r) => r.status === 'resolved')
    }
    if (reportStatusFilter === 'rejected') {
      return reports.filter((r) => r.status === 'rejected')
    }
    if (reportStatusFilter === 'closed') {
      return reports.filter((r) => r.status === 'closed')
    }
    return reports
  }, [reports, reportStatusFilter])

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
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
              className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/40 bg-black/25 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              Refresh
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-3">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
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
                          <div className="px-4 py-5 text-sm text-white/72">Loading admin data…</div>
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
                                  <th className="px-3 py-2.5 sm:px-4">ID</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {requests.map((request) => (
                                  <tr key={request.id}>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      <div className="inline-flex items-center gap-2">
                                        <Users className="size-4 text-white/55" aria-hidden="true" />
                                        <span className="flex flex-col">
                                          <span>
                                            {request.requester_user?.blader_name
                                              || `User #${request.requester_user_id}`}
                                          </span>
                                          <span className="text-[11px] font-normal text-white/45">
                                            Request #{request.id}
                                          </span>
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {request.requester_user?.email || 'N/A'}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {formatDateTime(request.created_at)}
                                    </td>
                                    <td className="px-3 py-3 text-sm sm:px-4">
                                      <div className="flex items-center gap-1.5">
                                        {request.id_front_image_url ? (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              void idPreview.viewImage(
                                                request.id_front_image_url as string,
                                                `Organizer ID front · Request #${request.id}`,
                                              )
                                            }}
                                            disabled={idPreview.loadingUrl === request.id_front_image_url}
                                            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/20 bg-black/20 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/85 transition hover:border-white/35 hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            {idPreview.loadingUrl === request.id_front_image_url ? 'Loading…' : 'ID Front'}
                                          </button>
                                        ) : null}
                                        {request.id_back_image_url ? (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              void idPreview.viewImage(
                                                request.id_back_image_url as string,
                                                `Organizer ID back · Request #${request.id}`,
                                              )
                                            }}
                                            disabled={idPreview.loadingUrl === request.id_back_image_url}
                                            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-white/20 bg-black/20 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/85 transition hover:border-white/35 hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            {idPreview.loadingUrl === request.id_back_image_url ? 'Loading…' : 'ID Back'}
                                          </button>
                                        ) : null}
                                        {!request.id_front_image_url && !request.id_back_image_url ? (
                                          <span className="text-[11px] text-white/40">No ID on file</span>
                                        ) : null}
                                      </div>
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
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <AlertTriangle className="size-4 text-bleyd-accent" aria-hidden="true" />
                              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                                Duel Incident Reports
                              </h3>
                            </div>

                            {/* FE-02: Status filter bar */}
                            <div className="flex flex-wrap items-center gap-1">
                              {(
                                [
                                  { key: 'actionable', label: 'Actionable' },
                                  { key: 'open', label: 'Open' },
                                  { key: 'under_review', label: 'Under Review' },
                                  { key: 'resolved', label: 'Resolved' },
                                  { key: 'rejected', label: 'Rejected' },
                                  { key: 'closed', label: 'Closed' },
                                  { key: 'all', label: 'All' },
                                ] as const
                              ).map(({ key, label }) => (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setReportStatusFilter(key)}
                                  className={cn(
                                    'inline-flex h-7 items-center rounded-sm border px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition',
                                    reportStatusFilter === key
                                      ? 'border-bleyd-accent/40 bg-bleyd-accent/12 text-bleyd-accent'
                                      : 'border-transparent bg-black/20 text-white/75 hover:border-white/12 hover:bg-white/7',
                                  )}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        {isLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading report queue…</div>
                        ) : errorMessage ? (
                          <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
                        ) : filteredReports.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">No reports match this filter.</div>
                        ) : (
                          <>
                            <div className="overflow-x-auto">
                              <table className="min-w-full divide-y divide-white/8">
                                <thead>
                                  <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                    <th className="px-3 py-2.5 sm:px-4">Reported User</th>
                                    <th className="px-3 py-2.5 sm:px-4">Reporter</th>
                                    <th className="px-3 py-2.5 sm:px-4">Reason</th>
                                    <th className="px-3 py-2.5 sm:px-4">Status</th>
                                    <th className="px-3 py-2.5 sm:px-4">Strikes</th>
                                    <th className="px-3 py-2.5 sm:px-4">Severity / Category</th>
                                    <th className="px-3 py-2.5 sm:px-4">Created</th>
                                    <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/6">
                                  {filteredReports.map((report) => (
                                    <Fragment key={report.id}>
                                      <tr>
                                        {/* Reported User */}
                                        <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                          {report.reported_user?.blader_name
                                            || `User #${report.reported_user_id ?? 'N/A'}`}
                                        </td>

                                        {/* Reporter */}
                                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                          {report.reporter_user?.blader_name
                                            || (report.reporter_is_anonymous
                                              ? 'Anonymous'
                                              : `User #${report.reporter_user_id ?? 'N/A'}`)}
                                        </td>

                                        {/* FE-05: Reason column */}
                                        <td
                                          className="max-w-[160px] px-3 py-3 text-sm text-white/70 sm:px-4"
                                          title={report.details ?? ''}
                                        >
                                          {report.details
                                            ? report.details.length > 80
                                              ? `${report.details.slice(0, 80)}…`
                                              : report.details
                                            : '—'}
                                        </td>

                                        {/* Status */}
                                        <td className="px-3 py-3 text-sm text-white/70 capitalize sm:px-4">
                                          {report.status.replace('_', ' ')}
                                        </td>

                                        {/* FE-06: Strikes column */}
                                        <td className="px-3 py-3 text-sm sm:px-4">
                                          {(report.reported_user_strike_count ?? 0) >= 2 ? (
                                            <span className="inline-flex rounded-sm border border-red-500/40 bg-red-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">
                                              &#9889; {report.reported_user_strike_count ?? 0}
                                            </span>
                                          ) : (
                                            <span className="text-white/70">
                                              {report.reported_user_strike_count ?? 0}
                                            </span>
                                          )}
                                        </td>

                                        {/* FE-05: Severity + Category */}
                                        <td className="px-3 py-3 text-sm sm:px-4">
                                          <div className="flex flex-wrap items-center gap-1">
                                            <span className="capitalize text-white/70">{report.severity}</span>
                                            {report.category ? (
                                              <span className="inline-flex rounded-sm border border-white/20 bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/70">
                                                {report.category}
                                              </span>
                                            ) : null}
                                          </div>
                                        </td>

                                        {/* Created */}
                                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                          {formatDateTime(report.created_at)}
                                        </td>

                                        {/* Actions */}
                                        <td className="px-3 py-3 sm:px-4">
                                          <div className="flex items-center justify-end gap-1.5">
                                            {/* Comments toggle */}
                                            <button
                                              type="button"
                                              onClick={() => void handleToggleComments(report.id)}
                                              title="View comments"
                                              className={cn(
                                                'inline-flex h-8 w-8 items-center justify-center rounded-sm border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                                                expandedReportId === report.id
                                                  ? 'border-bleyd-accent/50 bg-bleyd-accent/12 text-bleyd-accent'
                                                  : 'border-white/15 bg-black/20 text-white/60 hover:border-white/30 hover:text-white/80',
                                              )}
                                              aria-label="Toggle comments"
                                            >
                                              <MessageSquare className="size-3.5" aria-hidden="true" />
                                            </button>

                                            {/* FE-01: Appeal chat button */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setAppealChatReportId(report.id)
                                                setIsAppealChatOpen(true)
                                              }}
                                              title="Open appeal chat"
                                              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/10 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent transition hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                                              aria-label="Open appeal chat"
                                            >
                                              Chat
                                            </button>

                                            {/* FE-03: Decision buttons */}
                                            {report.status === 'open' || report.status === 'under_review' ? (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() => openDecisionDialog(report, 'resolved')}
                                                  className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                                >
                                                  Resolve
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => openDecisionDialog(report, 'rejected')}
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

                                      {/* FE-07: Expanded comments row */}
                                      {expandedReportId === report.id ? (
                                        <tr key={`comments-${report.id}`}>
                                          <td
                                            colSpan={8}
                                            className="bg-black/20 px-4 py-3"
                                          >
                                            {loadingCommentIds.has(report.id) ? (
                                              <p className="text-xs text-white/55">Loading comments…</p>
                                            ) : !reportComments[report.id] || reportComments[report.id].length === 0 ? (
                                              <p className="text-xs text-white/55">No responses yet.</p>
                                            ) : (
                                              <div className="space-y-2">
                                                {reportComments[report.id].map((comment) => (
                                                  <div
                                                    key={comment.id}
                                                    className="flex items-start gap-2"
                                                  >
                                                    <div className="flex-1">
                                                      <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-[11px] font-semibold text-white/80">
                                                          {comment.author_user?.blader_name
                                                            || `User #${comment.author_user_id ?? 'N/A'}`}
                                                        </span>
                                                        <span className="text-[10px] text-white/45">
                                                          {formatDateTime(comment.created_at)}
                                                        </span>
                                                        {comment.is_internal ? (
                                                          <span className="inline-flex rounded-sm border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-amber-400">
                                                            Internal
                                                          </span>
                                                        ) : (
                                                          <span className="inline-flex rounded-sm border border-white/20 bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/60">
                                                            Response
                                                          </span>
                                                        )}
                                                      </div>
                                                      <p className="mt-0.5 text-xs text-white/70">{comment.comment}</p>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </td>
                                        </tr>
                                      ) : null}
                                    </Fragment>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* FE-03: Report Decision Dialog */}
                            <Dialog
                              open={decisionTargetReport !== null}
                              onOpenChange={(open) => {
                                if (!open && !isSubmittingDecision) {
                                  setDecisionTargetReport(null)
                                  setDecisionAction(null)
                                  setDecisionNote('')
                                  setDecisionPenaltyPoints('')
                                  setDecisionSeverity('')
                                  setDecisionPenaltyTarget('reported_player')
                                  setDecisionErrorMessage(null)
                                }
                              }}
                            >
                              <DialogContent
                                className="border-white/12 bg-[#0e1117] text-white sm:max-w-md"
                                aria-describedby={undefined}
                              >
                                <DialogHeader>
                                  <div className="flex items-center gap-2">
                                    <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
                                    <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                                      Decide Report —{' '}
                                      {decisionTargetReport?.reported_user?.blader_name
                                        ?? `User #${decisionTargetReport?.reported_user_id ?? 'N/A'}`}
                                    </DialogTitle>
                                  </div>
                                </DialogHeader>

                                <div className="space-y-3">
                                  {/* Decision note */}
                                  <div className="space-y-1.5">
                                    <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                                      Decision Note <span className="text-[#f2b36f]">*</span>
                                    </label>
                                    <textarea
                                      rows={3}
                                      value={decisionNote}
                                      onChange={(e) => setDecisionNote(e.target.value)}
                                      placeholder="Describe the decision rationale (min 3 characters)"
                                      className="w-full resize-none rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50"
                                    />
                                  </div>

                                  {/* Severity select */}
                                  <div className="space-y-1.5">
                                    <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                                      Severity (optional)
                                    </label>
                                    <select
                                      value={decisionSeverity}
                                      onChange={(e) => setDecisionSeverity(e.target.value)}
                                      className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50"
                                    >
                                      <option value="">— keep current —</option>
                                      <option value="low">Low</option>
                                      <option value="medium">Medium</option>
                                      <option value="high">High</option>
                                      <option value="critical">Critical</option>
                                    </select>
                                  </div>

                                  {/* FE-04: Verdict score reduction — only for resolved */}
                                  {decisionAction === 'resolved' ? (
                                    <div className="space-y-2.5 rounded-sm border border-white/10 bg-black/20 p-3">
                                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                                        Verdict: Deduct Points
                                      </p>

                                      {/* Penalty target segmented selector */}
                                      <div className="flex gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setDecisionPenaltyTarget('reported_player')}
                                          className={cn(
                                            'flex-1 rounded-sm border py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                                            decisionPenaltyTarget === 'reported_player'
                                              ? 'border-bleyd-accent/50 bg-bleyd-accent/15 text-bleyd-accent'
                                              : 'border-white/15 bg-black/20 text-white/60 hover:border-white/30 hover:text-white/80',
                                          )}
                                        >
                                          Reported Player
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setDecisionPenaltyTarget('reporter')}
                                          className={cn(
                                            'flex-1 rounded-sm border py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                                            decisionPenaltyTarget === 'reporter'
                                              ? 'border-amber-400/50 bg-amber-400/12 text-amber-400'
                                              : 'border-white/15 bg-black/20 text-white/60 hover:border-white/30 hover:text-white/80',
                                          )}
                                        >
                                          Reporter
                                        </button>
                                      </div>

                                      <input
                                        type="number"
                                        min="0"
                                        max="1000"
                                        step="1"
                                        value={decisionPenaltyPoints}
                                        onChange={(e) => setDecisionPenaltyPoints(e.target.value)}
                                        placeholder="Leave blank for no penalty"
                                        className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50"
                                      />
                                      <p className="text-[10px] text-white/45">
                                        {decisionPenaltyTarget === 'reporter'
                                          ? 'Deducted from the false reporter.'
                                          : 'Deducted from the reported (guilty) player.'}
                                      </p>
                                    </div>
                                  ) : null}

                                  {decisionErrorMessage ? (
                                    <p className="text-xs text-[#f2b36f]">{decisionErrorMessage}</p>
                                  ) : null}
                                </div>

                                <DialogFooter>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDecisionTargetReport(null)
                                      setDecisionAction(null)
                                      setDecisionNote('')
                                      setDecisionPenaltyPoints('')
                                      setDecisionSeverity('')
                                      setDecisionPenaltyTarget('reported_player')
                                      setDecisionErrorMessage(null)
                                    }}
                                    disabled={isSubmittingDecision}
                                    className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleSubmitDecision()}
                                    disabled={isSubmittingDecision}
                                    className={cn(
                                      'inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border px-4 text-xs font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60',
                                      decisionAction === 'resolved'
                                        ? 'border-bleyd-accent/70 bg-bleyd-accent/90 text-black hover:bg-[#7bd7d3]'
                                        : 'border-white/20 bg-black/20 text-white hover:border-white/35 hover:bg-white/8',
                                    )}
                                  >
                                    {isSubmittingDecision
                                      ? 'Submitting…'
                                      : decisionAction === 'resolved'
                                        ? 'Confirm Resolve'
                                        : 'Confirm Reject'}
                                  </button>
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>
                          <AppealChatModal
                            open={isAppealChatOpen}
                            onOpenChange={setIsAppealChatOpen}
                            reportId={appealChatReportId}
                            currentUserId={accountOwnerUserId}
                            canSend={true}
                            token={authSession.token}
                          />
                          </>
                        )}
                      </CardInset>
                    ) : activeSection === 'players' ? (
                      <CardInset className="border-white/10 bg-black/25 p-0">
                        <div className="border-b border-white/8 px-3 py-2.5 sm:px-4">
                          <div className="flex items-center gap-2">
                            <Swords className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
                              Player Management
                            </h3>
                          </div>
                        </div>

                        {/* User directory (PRD-19): every user, manageable regardless of ranking score */}
                        <div className="flex flex-col gap-2 border-b border-white/8 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                          <div className="flex items-center gap-2">
                            <Users className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/80">
                              User Directory
                            </span>
                            <span className="rounded-sm border border-white/12 bg-white/5 px-1.5 py-0.5 text-[11px] font-semibold text-white/60">
                              {directoryTotal.toLocaleString()} total
                            </span>
                          </div>
                          <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-72">
                            <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                            <input
                              type="search"
                              name="admin-user-search"
                              autoComplete="off"
                              aria-label="Search users by blader name, email, or id"
                              placeholder="Search name, email, or id…"
                              value={directorySearch}
                              onChange={(event) => setDirectorySearch(event.target.value)}
                              className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                            />
                          </label>
                        </div>

                        {isLoading || isDirectoryLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading users…</div>
                        ) : directoryUsers.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">
                            {directorySearch.trim()
                              ? `No users match "${directorySearch.trim()}".`
                              : 'No users found.'}
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-white/8">
                              <thead>
                                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                  <th className="px-3 py-2.5 sm:px-4">Player</th>
                                  <th className="px-3 py-2.5 sm:px-4">Email</th>
                                  <th className="px-3 py-2.5 sm:px-4">Role</th>
                                  <th className="px-3 py-2.5 sm:px-4">Status</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {directoryUsers.map((user) => {
                                  const isChild = user.account_type === 'child'
                                  const isStaff = user.roles.includes('admin') || user.roles.includes('moderator')
                                  const label = user.blader_name || user.email || `User #${user.id}`
                                  return (
                                    <tr key={`${user.account_type}-${user.id}`}>
                                      <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                        <div className="flex items-center gap-2">
                                          {isChild ? (
                                            <Baby className="size-4 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
                                          ) : (
                                            <Users className="size-4 shrink-0 text-white/55" aria-hidden="true" />
                                          )}
                                          <span>{user.blader_name || (isChild ? `Child #${user.id}` : `User #${user.id}`)}</span>
                                          {isChild ? (
                                            <span className="rounded-sm border border-bleyd-accent/40 bg-bleyd-accent/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent">Child</span>
                                          ) : null}
                                        </div>
                                      </td>
                                      <td className="whitespace-nowrap px-3 py-3 text-sm text-white/65 sm:px-4">
                                        {user.email ?? '—'}
                                      </td>
                                      <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                        {isChild ? (
                                          user.parent ? (
                                            <Link to={routePaths.adminPlayerDetail(user.parent.id)} className="text-bleyd-accent hover:underline">
                                              Child of {user.parent.blader_name ?? `User #${user.parent.id}`}
                                            </Link>
                                          ) : (
                                            <span className="text-white/45">Child</span>
                                          )
                                        ) : (
                                          <span className="capitalize">{user.role ?? '—'}</span>
                                        )}
                                      </td>
                                      <td className="px-3 py-3 text-sm sm:px-4">
                                        {user.is_suspended ? (
                                          <span className="inline-flex items-center gap-1 rounded-sm border border-red-500/40 bg-red-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-red-400">
                                            <CalendarClock className="size-3 shrink-0" aria-hidden="true" />
                                            {user.suspension_ends_at
                                              ? `Until ${formatDateTime(user.suspension_ends_at)}`
                                              : 'Permanent'}
                                          </span>
                                        ) : (
                                          <span className="text-[11px] uppercase tracking-[0.08em] text-white/45">Active</span>
                                        )}
                                      </td>
                                      <td className="px-3 py-3 sm:px-4">
                                        <div className="flex items-center justify-end gap-1.5">
                                          <Link
                                            to={isChild ? routePaths.adminChildDetail(user.id) : routePaths.adminPlayerDetail(user.id)}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-white/15 bg-white/5 text-white/70 transition hover:border-bleyd-accent/50 hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50"
                                            aria-label={`View activity for ${label}`}
                                            title="View activity logs"
                                          >
                                            <Eye className="size-3.5" aria-hidden="true" />
                                          </Link>
                                          {isChild ? null : user.is_suspended ? (
                                            <button
                                              type="button"
                                              onClick={() => void handleLiftRestriction(user.id)}
                                              className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent transition hover:border-bleyd-accent/60 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50"
                                              aria-label={`Lift restriction for ${label}`}
                                              title="Lift restriction"
                                            >
                                              <ShieldCheck className="size-3.5" aria-hidden="true" />
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              disabled={isStaff}
                                              onClick={() => openRestrictionDialog(user.id, label)}
                                              className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50 disabled:cursor-not-allowed disabled:opacity-40"
                                              aria-label={`Suspend ${label}`}
                                              title={isStaff ? 'Staff accounts cannot be suspended here' : 'Suspend account'}
                                            >
                                              <Ban className="size-3.5" aria-hidden="true" />
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Ranking scores (leaderboard) — distinct from the directory above */}
                        <div className="flex flex-col gap-2 border-b border-t border-white/8 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                          <div className="flex items-center gap-2">
                            <Trophy className="size-4 text-bleyd-accent" aria-hidden="true" />
                            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-white/80">
                              Ranking Scores
                            </span>
                          </div>
                          <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-72">
                            <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                            <input
                              type="search"
                              name="admin-ranking-search"
                              autoComplete="off"
                              aria-label="Search ranking scores by blader name or email"
                              placeholder="Search player to edit points…"
                              value={rankingSearch}
                              onChange={(event) => setRankingSearch(event.target.value)}
                              className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                            />
                          </label>
                        </div>

                        {rankingBoards.length > 1 ? (
                          <div className="flex items-center gap-2 border-b border-white/8 px-3 py-2 sm:px-4">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/50">Board:</span>
                            <div className="flex flex-wrap gap-1.5">
                              {rankingBoards.map((board) => (
                                <button
                                  key={board.id}
                                  type="button"
                                  onClick={() => void handleBoardChange(board.id)}
                                  className={cn(
                                    'inline-flex h-7 items-center rounded-sm border px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition',
                                    selectedBoardId === board.id
                                      ? 'border-bleyd-accent/50 bg-bleyd-accent/12 text-bleyd-accent'
                                      : 'border-white/15 bg-black/20 text-white/60 hover:border-white/30 hover:text-white/80',
                                  )}
                                >
                                  {board.name ?? board.season_key ?? `Board #${board.id}`}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : null}

                        {isLoading || isBoardLoading ? (
                          <div className="px-4 py-5 text-sm text-white/72">Loading players…</div>
                        ) : players.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">
                            {rankingSearch.trim()
                              ? `No players match "${rankingSearch.trim()}".`
                              : 'No ranked players found.'}
                          </div>
                        ) : (
                          <>
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-white/8">
                              <thead>
                                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                                  <th className="px-3 py-2.5 sm:px-4">Rank</th>
                                  <th className="px-3 py-2.5 sm:px-4">Player</th>
                                  <th className="px-3 py-2.5 sm:px-4">Points</th>
                                  <th className="px-3 py-2.5 sm:px-4">W / L</th>
                                  <th className="px-3 py-2.5 sm:px-4">Matches</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {players.map((player, index) => (
                                  <tr key={player.id}>
                                    <td className="px-3 py-3 text-sm font-semibold text-bleyd-accent sm:px-4">
                                      #{player.rank_position && player.rank_position > 0 ? player.rank_position : index + 1}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                          <Users className="size-4 shrink-0 text-white/55" aria-hidden="true" />
                                          <span>{player.user?.blader_name || `Player #${player.user_id}`}</span>
                                          {isPlayerRestricted(player) ? (
                                            <span className="inline-flex rounded-sm border border-red-500/40 bg-red-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-red-400">
                                              Restricted
                                            </span>
                                          ) : null}
                                        </div>
                                        {isPlayerRestricted(player) ? (
                                          <div className="flex items-center gap-1 text-[11px] text-white/45">
                                            <CalendarClock className="size-3.5 shrink-0 text-red-300/80" aria-hidden="true" />
                                            <span>
                                              {player.user?.suspension_ends_at
                                                ? `Until ${formatDateTime(player.user.suspension_ends_at)}`
                                                : 'Permanent restriction'}
                                            </span>
                                          </div>
                                        ) : null}
                                      </div>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {player.points ?? '0'} PTS
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {player.wins ?? 0} / {player.losses ?? 0}
                                    </td>
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {player.matches_played ?? 0}
                                    </td>
                                    <td className="px-3 py-3 sm:px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditErrorMessage(null)
                                            setEditPoints(String(player.points ?? 0))
                                            setEditTargetPlayer(player)
                                          }}
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent transition hover:border-bleyd-accent/60 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50"
                                          aria-label="Edit player"
                                        >
                                          <Pencil className="size-3.5" aria-hidden="true" />
                                        </button>
                                        {isPlayerRestricted(player) ? (
                                          <button
                                            type="button"
                                            onClick={() => void handleLiftRestriction(player.user_id)}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent transition hover:border-bleyd-accent/60 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50"
                                            aria-label="Lift restriction"
                                            title="Lift restriction"
                                          >
                                            <ShieldCheck className="size-3.5" aria-hidden="true" />
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => openRestrictionDialog(
                                              player.user_id,
                                              player.user?.blader_name ?? `Player #${player.user_id}`,
                                            )}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/50"
                                            aria-label="Restrict player"
                                            title="Restrict account"
                                          >
                                            <Ban className="size-3.5" aria-hidden="true" />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {/* Edit Dialog */}
                          <Dialog
                            open={editTargetPlayer !== null}
                            onOpenChange={(open) => {
                              if (!open && !isEditingPlayer) {
                                setEditTargetPlayer(null)
                                setEditPoints('')
                                setEditErrorMessage(null)
                              }
                            }}
                          >
                            <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-sm" aria-describedby={undefined}>
                              <DialogHeader>
                                <div className="flex items-center gap-2">
                                  <Pencil className="size-4 text-bleyd-accent" aria-hidden="true" />
                                  <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                                    Edit Player
                                  </DialogTitle>
                                </div>
                              </DialogHeader>

                              <p className="text-sm text-white/75">
                                Adjusting points for{' '}
                                <span className="font-semibold text-white">
                                  {editTargetPlayer?.user?.blader_name ?? `Player #${editTargetPlayer?.id}`}
                                </span>
                              </p>

                              <div className="space-y-1.5">
                                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                                  Points
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={editPoints}
                                  onChange={(e) => setEditPoints(e.target.value)}
                                  className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50"
                                  placeholder="0.00"
                                />
                              </div>

                              {editErrorMessage ? (
                                <p className="text-xs text-[#f2b36f]">{editErrorMessage}</p>
                              ) : null}

                              <DialogFooter>
                                <button
                                  type="button"
                                  onClick={() => { setEditTargetPlayer(null); setEditPoints(''); setEditErrorMessage(null) }}
                                  disabled={isEditingPlayer}
                                  className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleEditPlayer()}
                                  disabled={isEditingPlayer}
                                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {isEditingPlayer ? 'Saving…' : 'Save'}
                                </button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>

                          </>
                        )}

                        <AdminPlayerRestrictionDialog
                          open={restrictionSubject !== null}
                          subjectLabel={restrictionSubject?.label ?? null}
                          duration={restrictionDuration}
                          reason={restrictionReason}
                          errorMessage={restrictionErrorMessage}
                          isSubmitting={isApplyingRestriction}
                          onOpenChange={(open) => {
                            if (!open && !isApplyingRestriction) {
                              resetRestrictionDialog()
                            }
                          }}
                          onReasonChange={setRestrictionReason}
                          onDurationChange={setRestrictionDuration}
                          onSubmit={() => void handleRestrictSubject()}
                        />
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
                          <div className="px-4 py-5 text-sm text-white/72">Loading organizer accounts…</div>
                        ) : errorMessage ? (
                          <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
                        ) : organizerGrants.length === 0 ? (
                          <div className="px-4 py-5 text-sm text-white/66">No organizer grants.</div>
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
                                  <th className="px-3 py-2.5 sm:px-4">Free Creations</th>
                                  <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/6">
                                {organizerGrants.map((grant) => (
                                  <tr key={grant.id}>
                                    <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                                      {grant.user?.blader_name || `User #${grant.user_id}`}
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
                                    <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                                      {grant.free_tournament_creations_remaining}
                                    </td>
                                    <td className="px-3 py-3 text-right sm:px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        {grant.id_front_image_url ? (
                                          <button
                                            type="button"
                                            disabled={idPreview.loadingUrl === grant.id_front_image_url}
                                            onClick={() => void idPreview.viewImage(
                                              grant.id_front_image_url as string,
                                              `Organizer ID front · Grant #${grant.id}`,
                                            )}
                                            className="inline-flex items-center rounded-sm border border-white/20 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/85 transition hover:bg-white/8 disabled:opacity-50"
                                          >
                                            {idPreview.loadingUrl === grant.id_front_image_url ? 'Loading…' : 'ID Front'}
                                          </button>
                                        ) : null}
                                        {grant.id_back_image_url ? (
                                          <button
                                            type="button"
                                            disabled={idPreview.loadingUrl === grant.id_back_image_url}
                                            onClick={() => void idPreview.viewImage(
                                              grant.id_back_image_url as string,
                                              `Organizer ID back · Grant #${grant.id}`,
                                            )}
                                            className="inline-flex items-center rounded-sm border border-white/20 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/85 transition hover:bg-white/8 disabled:opacity-50"
                                          >
                                            {idPreview.loadingUrl === grant.id_back_image_url ? 'Loading…' : 'ID Back'}
                                          </button>
                                        ) : null}
                                        {grant.status === 'active' ? (
                                          <button
                                            type="button"
                                            disabled={actioningGrantId !== null}
                                            onClick={() => void handleGrantAction(grant.id, 'revoke')}
                                            className="inline-flex items-center rounded-sm border border-[#f2b36f]/45 bg-[#f2b36f]/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 disabled:opacity-50"
                                          >
                                            {actioningGrantId === grant.id ? 'Working…' : 'Revoke'}
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            disabled={actioningGrantId !== null}
                                            onClick={() => void handleGrantAction(grant.id, 'reactivate')}
                                            className="inline-flex items-center rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/12 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:bg-bleyd-accent/20 disabled:opacity-50"
                                          >
                                            {actioningGrantId === grant.id ? 'Working…' : 'Reactivate'}
                                          </button>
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
                    )}
                    <p className="mt-2 text-xs text-white/55">
                      Need deeper audit data? Use the related admin API endpoints.
                    </p>
                    {idPreview.errorMessage ? (
                      <p className="mt-2 text-xs text-[#f2b36f]">{idPreview.errorMessage}</p>
                    ) : null}
                    <Dialog
                      open={idPreview.proofModal !== null}
                      onOpenChange={(open) => {
                        if (!open) {
                          idPreview.closeProofModal()
                        }
                      }}
                    >
                      <DialogContent className="max-w-3xl" aria-describedby={undefined}>
                        <DialogHeader>
                          <DialogTitle>{idPreview.proofModal?.label ?? 'ID Image'}</DialogTitle>
                        </DialogHeader>
                        {idPreview.proofModal ? (
                          <div className="flex items-center justify-center overflow-hidden rounded-md bg-black/40">
                            <img
                              src={idPreview.proofModal.blobUrl}
                              alt={idPreview.proofModal.label}
                              className="max-h-[70vh] w-auto object-contain"
                            />
                          </div>
                        ) : null}
                      </DialogContent>
                    </Dialog>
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
  )
}
