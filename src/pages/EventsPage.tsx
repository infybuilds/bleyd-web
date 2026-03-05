import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight, MapPin, Search, ShieldCheck } from 'lucide-react'

import { Badge } from '../components/ui/badge'
import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import {
  AuthApiError,
  createOrganizerRequest,
  fetchAuthProfile,
  invalidateAuthProfileCache,
} from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { apiRequest } from '../services/http/client'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { syncProfileSuccess } from '../store/slices/authSlice'
import { cn } from '../utils/cn'

type TournamentRow = {
  id: string
  title: string
  city: string
  dateLabel: string
  organizer: string
  organizerUserId: number | null
  requireCheckIn: boolean
  viewerPlayerStatus: string | null
}

type DataEnvelope<T> = {
  data: T
}

type TournamentResource = {
  id: number | string
  slug?: string | null
  title?: string | null
  starts_at?: string | null
  organizer_user_id?: number | null
  organizer_user?: {
    username?: string | null
    name?: string | null
  } | null
  registration?: {
    require_check_in?: boolean
  } | null
  viewer_player?: {
    status?: string | null
  } | null
  city?: { name?: string | null } | null
  city_id?: number | null
}

type TournamentJoinResponse = {
  id: number
  status?: string | null
}

function formatDateLabel(value?: string | null) {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function toTournamentRow(resource: TournamentResource): TournamentRow {
  return {
    id: String(resource.slug ?? resource.id),
    title: resource.title?.trim() || 'Untitled Tournament',
    city: resource.city?.name || (resource.city_id ? `City #${resource.city_id}` : 'TBA'),
    dateLabel: formatDateLabel(resource.starts_at),
    organizerUserId:
      typeof resource.organizer_user_id === 'number' ? resource.organizer_user_id : null,
    requireCheckIn: resource.registration?.require_check_in === true,
    viewerPlayerStatus: resource.viewer_player?.status?.trim().toLowerCase() || null,
    organizer:
      resource.organizer_user?.username ||
      resource.organizer_user?.name ||
      'Unknown Organizer',
  }
}

function resolveTournamentAction(
  item: TournamentRow,
  options: { viewerUserId: number | null },
): 'open' | 'register' | 'waiting' {
  const { viewerUserId } = options

  const isOwnedByViewer = viewerUserId !== null && item.organizerUserId === viewerUserId
  if (isOwnedByViewer) {
    return 'open'
  }

  if (item.viewerPlayerStatus === 'active') {
    return 'open'
  }

  if (item.viewerPlayerStatus === 'pending') {
    return 'waiting'
  }

  return 'register'
}

function parseApiErrorMessage(error: unknown) {
  if (error instanceof Error) {
    const raw = error.message?.trim()
    if (!raw) {
      return 'Unable to process request right now.'
    }

    try {
      const parsed = JSON.parse(raw) as
        | { message?: string; errors?: Record<string, string[] | string> }
        | null
      if (parsed?.errors) {
        const firstError = Object.values(parsed.errors)
          .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
          .map((entry) => String(entry).trim())
          .find(Boolean)

        if (firstError) {
          return firstError
        }
      }

      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim()
      }
    } catch {
      // Ignore parse issues and return raw message.
    }

    return raw
  }

  return 'Unable to process request right now.'
}

function TournamentCard({
  item,
  action,
  isRegistering,
  feedback,
  onRegister,
}: {
  item: TournamentRow
  action: 'open' | 'register' | 'waiting'
  isRegistering: boolean
  feedback?: { tone: 'accent' | 'warning'; message: string }
  onRegister: (item: TournamentRow) => void
}) {
  return (
    <CardInset className="border-white/8 p-3 transition hover:border-bleyd-accent/30">
      <div className="grid gap-2.5 md:grid-cols-[1.4fr_1fr_1fr_0.8fr_auto] md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/92">
            {item.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/55 md:hidden">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
              {item.city}
            </span>
            <span>•</span>
            <span>{item.dateLabel}</span>
            <span>•</span>
            <span>{item.organizer}</span>
          </div>
        </div>
        <div className="hidden text-sm text-white/70 md:block">{item.city}</div>
        <div className="hidden text-sm text-white/70 md:block">{item.dateLabel}</div>
        <div className="hidden text-sm text-white/70 md:block">{item.organizer}</div>
        <div className="flex justify-start md:justify-end">
          {action === 'open' ? (
            <Link
              to={routePaths.tournamentDetail(item.id)}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/30 bg-black/15 px-3 text-xs font-semibold text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
            >
              Open
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
          {action === 'register' ? (
            <button
              type="button"
              onClick={() => onRegister(item)}
              disabled={isRegistering}
              className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/60 bg-bleyd-accent/10 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-bleyd-accent/85 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRegistering ? 'Registering...' : 'Register'}
            </button>
          ) : null}
          {action === 'waiting' ? (
            <button
              type="button"
              disabled
              className="inline-flex h-8 items-center justify-center rounded-sm border border-white/20 bg-black/15 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/68"
            >
              Waiting for confirmation
            </button>
          ) : null}
        </div>
      </div>
      {feedback ? (
        <p className={cn('mt-2 text-xs', feedback.tone === 'accent' ? 'text-bleyd-accent' : 'text-[#f2b36f]')}>
          {feedback.message}
        </p>
      ) : null}
    </CardInset>
  )
}

export function EventsPage() {
  const dispatch = useAppDispatch()
  const authSession = useAppSelector((state) => state.auth)
  const canCreateTournament = authSession.capabilities.can_create_tournament
  const canRequestOrganizerRole =
    !canCreateTournament && authSession.capabilities.can_request_organizer
  const hasPendingOrganizerRequest =
    !canCreateTournament && authSession.capabilities.has_pending_organizer_request
  const [tournaments, setTournaments] = useState<TournamentRow[]>([])
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(true)
  const [tournamentsError, setTournamentsError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false)
  const [registeringTournamentId, setRegisteringTournamentId] = useState<string | null>(null)
  const [registrationFeedbackByTournament, setRegistrationFeedbackByTournament] = useState<
    Record<string, { tone: 'accent' | 'warning'; message: string }>
  >({})
  const [requestFeedback, setRequestFeedback] = useState<{
    tone: 'accent' | 'warning'
    message: string
  } | null>(null)

  useEffect(() => {
    if (!authSession.isAuthenticated || canCreateTournament) {
      return
    }

    let isCancelled = false

    void (async () => {
      try {
        const refreshedProfile = await fetchAuthProfile()
        if (isCancelled) {
          return
        }

        dispatch(syncProfileSuccess({ user: refreshedProfile.user }))
      } catch {
        // Keep existing UI state when profile refresh fails.
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [authSession.isAuthenticated, canCreateTournament, dispatch])

  useEffect(() => {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      void (async () => {
        setIsLoadingTournaments(true)
        setTournamentsError(null)

        try {
          const params = new URLSearchParams({
            per_page: '25',
            sort_by: 'starts_at',
            sort_dir: 'asc',
          })

          const trimmedSearch = searchQuery.trim()
          if (trimmedSearch) {
            params.set('search', trimmedSearch)
          }

          const response = await apiRequest<DataEnvelope<TournamentResource[]>>(
            `/tournaments?${params.toString()}`,
            {
              signal: controller.signal,
              token: authSession.token,
            },
          )

          setTournaments((response.data ?? []).map(toTournamentRow))
        } catch (error) {
          if (controller.signal.aborted) {
            return
          }

          if (error instanceof Error) {
            setTournamentsError(error.message)
          } else {
            setTournamentsError('Unable to load tournaments.')
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoadingTournaments(false)
          }
        }
      })()
    }, 250)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [authSession.token, reloadKey, searchQuery])

  async function handleRequestOrganizerAccess() {
    if (!canRequestOrganizerRole || isSubmittingRequest) {
      return
    }

    setIsSubmittingRequest(true)
    setRequestFeedback(null)

    try {
      const response = await createOrganizerRequest()
      setRequestFeedback({
        tone: 'accent',
        message: response.message || 'Organizer request submitted successfully.',
      })

      try {
        invalidateAuthProfileCache()
        const refreshedProfile = await fetchAuthProfile()
        dispatch(syncProfileSuccess({ user: refreshedProfile.user }))
      } catch {
        // Keep the success state even when profile re-sync fails.
      }
    } catch (error) {
      const message =
        error instanceof AuthApiError
          ? error.message
          : 'Unable to submit organizer request right now.'

      setRequestFeedback({
        tone: 'warning',
        message,
      })
    } finally {
      setIsSubmittingRequest(false)
    }
  }

  async function handleRegisterTournament(item: TournamentRow) {
    if (!authSession.token || registeringTournamentId === item.id) {
      return
    }

    setRegisteringTournamentId(item.id)
    setRegistrationFeedbackByTournament((current) => {
      if (!(item.id in current)) {
        return current
      }

      const next = { ...current }
      delete next[item.id]
      return next
    })

    try {
      const response = await apiRequest<DataEnvelope<TournamentJoinResponse>>(
        `/tournaments/${item.id}/players`,
        {
          method: 'POST',
          token: authSession.token,
          body: {},
        },
      )

      const nextStatus = response.data?.status?.trim().toLowerCase()
      const fallbackStatus = item.requireCheckIn ? 'pending' : 'active'
      const resolvedStatus = nextStatus || fallbackStatus

      setTournaments((current) =>
        current.map((row) =>
          row.id === item.id
            ? {
                ...row,
                viewerPlayerStatus: resolvedStatus,
              }
            : row,
        ),
      )

      setRegistrationFeedbackByTournament((current) => ({
        ...current,
        [item.id]:
          resolvedStatus === 'pending'
            ? {
                tone: 'accent',
                message: 'Registration submitted. Waiting for organizer confirmation.',
              }
            : {
                tone: 'accent',
                message: 'Registered successfully. You can now open this tournament.',
              },
      }))
    } catch (error) {
      setRegistrationFeedbackByTournament((current) => ({
        ...current,
        [item.id]: {
          tone: 'warning',
          message: parseApiErrorMessage(error),
        },
      }))
    } finally {
      setRegisteringTournamentId(null)
    }
  }

  return (
    <MainLayout>
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
          <SiteNavbar />

          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <div className="space-y-3">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-white/8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="size-4 text-bleyd-accent" aria-hidden="true" />
                        <CardTitle className="text-sm sm:text-base">Tournaments</CardTitle>
                        <Badge tone="accent">Public</Badge>
                      </div>
                      <p className="text-xs text-white/55">
                        Live list from API.
                      </p>
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                      {canCreateTournament ? (
                        <Link
                          to={routePaths.tournamentCreate}
                          className="inline-flex h-9 items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent px-3 text-xs font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Create event
                        </Link>
                      ) : null}
                      <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-64">
                        <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                        <input
                          type="search"
                          placeholder="Search tournament..."
                          value={searchQuery}
                          onChange={(event) => {
                            setSearchQuery(event.target.value)
                          }}
                          className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-3">
                  <div className="hidden grid-cols-[1.4fr_1fr_1fr_0.8fr_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
                    <span>Title</span>
                    <span>City</span>
                    <span>Date</span>
                    <span>Organizer</span>
                    <span className="text-right">Action</span>
                  </div>
                  {isLoadingTournaments ? (
                    <CardInset className="border-white/8 px-3 py-5">
                      <p className="text-xs text-white/65">Loading tournaments...</p>
                    </CardInset>
                  ) : tournamentsError ? (
                    <CardInset className="border-[#f2b36f]/40 px-3 py-5">
                      <p className="text-xs text-[#f2b36f]">{tournamentsError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setReloadKey((current) => current + 1)
                        }}
                        className="mt-3 inline-flex h-8 items-center justify-center rounded-sm border border-[#f2b36f]/50 bg-[#f2b36f]/10 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f2b36f] transition hover:bg-[#f2b36f]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2b36f]/60"
                      >
                        Retry
                      </button>
                    </CardInset>
                  ) : tournaments.length === 0 ? (
                    <CardInset className="border-white/8 px-3 py-5">
                      <p className="text-xs text-white/65">
                        No tournaments found.
                      </p>
                    </CardInset>
                  ) : (
                    tournaments.map((item) => (
                      <TournamentCard
                        key={item.id}
                        item={item}
                        action={resolveTournamentAction(item, {
                          viewerUserId: authSession.userId,
                        })}
                        isRegistering={registeringTournamentId === item.id}
                        feedback={registrationFeedbackByTournament[item.id]}
                        onRegister={handleRegisterTournament}
                      />
                    ))
                  )}
                </CardContent>
              </Card>

              {!canCreateTournament ? (
                <Card>
                  <CardHeader className="border-b border-white/8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck
                          className="size-4 text-bleyd-accent"
                          aria-hidden="true"
                        />
                        <CardTitle className="text-sm">Create a Tournament</CardTitle>
                      </div>
                      <Badge tone="muted">Organizer Required</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-3">
                    <CardInset className="border-white/10">
                      {canRequestOrganizerRole ? (
                        <>
                          <p className="text-xs leading-5 text-white/65">
                            Only organizers can create tournaments. Submit a request and we will
                            review your organizer access.
                          </p>
                          <button
                            type="button"
                            onClick={handleRequestOrganizerAccess}
                            disabled={isSubmittingRequest}
                            className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent text-xs font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isSubmittingRequest
                              ? 'Submitting...'
                              : 'Request organizer role'}
                          </button>
                          {requestFeedback ? (
                            <p
                              className={cn(
                                'mt-2 text-xs',
                                requestFeedback.tone === 'accent'
                                  ? 'text-bleyd-accent'
                                  : 'text-[#f2b36f]',
                              )}
                            >
                              {requestFeedback.message}
                            </p>
                          ) : null}
                        </>
                      ) : hasPendingOrganizerRequest ? (
                        <p className="text-xs leading-5 text-white/65">
                          Your organizer request is pending review.
                        </p>
                      ) : (
                        <p className="text-xs leading-5 text-white/65">
                          Organizer access requests are not available for your account.
                        </p>
                      )}
                    </CardInset>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </section>
        </div>

      </div>
    </MainLayout>
  )
}

export default EventsPage
