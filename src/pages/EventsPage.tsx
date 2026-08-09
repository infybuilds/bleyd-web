import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Globe2, Lock, MapPin, Search } from 'lucide-react'

import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { MainLayout } from '../components/layouts/MainLayout'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { Input } from '../components/ui/input'
import {
  AuthApiError,
  cancelOrganizerRequest,
  createOrganizerRequest,
  fetchAuthProfile,
  refreshAuthProfile,
} from '../features/auth/services/authService'
import { LocationFilter } from '../components/filters/LocationFilter'
import { TournamentBanner } from '../features/tournaments/components/TournamentBanner'
import { formatPlayerCap } from '../features/tournaments/utils/playerCap'
import {
  parseTournamentListState,
  updateTournamentListSearchParams,
  type TournamentListStatePatch,
  type TournamentTab,
} from '../features/tournaments/utils/tournamentListState'
import { routePaths } from '../routes/route-paths'
import { apiRequest } from '../services/http/client'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { syncProfileSuccess } from '../store/slices/authSlice'
import { resolveApiAssetUrl } from '../utils/asset-url'
import { cn } from '../utils/cn'

type TournamentRow = {
  id: string
  title: string
  statusKey: string
  isPrivate: boolean
  city: string
  dateLabel: string
  timeLabel: string
  formatLabel: string
  bannerUrl: string | null
  playersCount: number
  maxPlayers: number | null
  startsAt: string | null
  organizer: string
  organizerUserId: number | null
  viewerPlayerId: number | null
  requireCheckIn: boolean
  checkInDuration: number | null
  checkInAdminOnly: boolean
  feeLabel: string
  viewerPlayerStatus: string | null
  viewerCheckedInAt: string | null
  viewerCanOpen: boolean | null
  viewerRequiresCheckIn: boolean | null
  viewerWaitingForAdminCheckIn: boolean | null
}

type PaginationMeta = {
  current_page?: number
  last_page?: number
  total?: number
  per_page?: number
}

type DataEnvelope<T> = {
  data: T
  meta?: PaginationMeta
}

type TournamentResource = {
  id: number | string
  slug?: string | null
  title?: string | null
  status?: string | null
  visibility?: 'public' | 'private' | null
  starts_at?: string | null
  banner_url?: string | null
  players_count?: number | null
  max_players?: number | null
  format?: { name?: string | null } | null
  type?: { name?: string | null } | null
  organizer_user_id?: number | null
  organizer_user?: {
    blader_name?: string | null
  } | null
  registration?: {
    require_check_in?: boolean
    check_in_duration?: number | null
    check_in_admin_only?: boolean
    fee_type?: string | null
    fee_amount?: number | string | null
    require_payment?: boolean
  } | null
  viewer_player?: {
    id?: number | null
    status?: string | null
    checked_in_at?: string | null
  } | null
  viewer_can_open?: boolean | null
  viewer_requires_check_in?: boolean | null
  viewer_waiting_for_admin_check_in?: boolean | null
  city?: { name?: string | null } | null
  city_id?: number | null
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

function formatTimeLabel(value?: string | Date | null) {
  if (!value) {
    return 'TBA'
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return typeof value === 'string' && value.trim() ? value : 'TBA'
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function formatTournamentLabel(value?: string | null) {
  const trimmed = value?.trim()
  if (!trimmed) {
    return 'TBA'
  }

  return trimmed
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function normalizeStatusKey(raw?: string | null) {
  if (!raw) {
    return ''
  }

  return raw.toLowerCase().trim().replace(/[-\s]+/g, '_')
}

const tournamentListCollator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function resolveFeeLabel(registration: TournamentResource['registration']): string {
  const amount = Number(registration?.fee_amount ?? 0)
  const isPaid = registration?.require_payment === true && Number.isFinite(amount) && amount > 0

  return isPaid ? `${amount.toFixed(2)} BZ` : 'Free'
}

function toTournamentRow(resource: TournamentResource): TournamentRow {
  const statusKey = normalizeStatusKey(resource.status)

  return {
    id: String(resource.slug ?? resource.id),
    title: resource.title?.trim() || 'Untitled Tournament',
    statusKey,
    isPrivate: resource.visibility === 'private',
    city: resource.city?.name || (resource.city_id ? `City #${resource.city_id}` : 'TBA'),
    dateLabel: formatDateLabel(resource.starts_at),
    timeLabel: formatTimeLabel(resource.starts_at),
    formatLabel: formatTournamentLabel(resource.format?.name ?? resource.type?.name),
    bannerUrl: resolveApiAssetUrl(resource.banner_url ?? null),
    playersCount: resource.players_count ?? 0,
    maxPlayers: resource.max_players ?? null,
    startsAt: resource.starts_at ?? null,
    organizerUserId:
      typeof resource.organizer_user_id === 'number' ? resource.organizer_user_id : null,
    viewerPlayerId: typeof resource.viewer_player?.id === 'number' ? resource.viewer_player.id : null,
    requireCheckIn: resource.registration?.require_check_in === true,
    checkInDuration:
      typeof resource.registration?.check_in_duration === 'number'
        ? resource.registration.check_in_duration
        : null,
    checkInAdminOnly: resource.registration?.check_in_admin_only === true,
    feeLabel: resolveFeeLabel(resource.registration),
    viewerPlayerStatus: resource.viewer_player?.status?.trim().toLowerCase() || null,
    viewerCheckedInAt: resource.viewer_player?.checked_in_at || null,
    viewerCanOpen: typeof resource.viewer_can_open === 'boolean' ? resource.viewer_can_open : null,
    viewerRequiresCheckIn:
      typeof resource.viewer_requires_check_in === 'boolean'
        ? resource.viewer_requires_check_in
        : null,
    viewerWaitingForAdminCheckIn:
      typeof resource.viewer_waiting_for_admin_check_in === 'boolean'
        ? resource.viewer_waiting_for_admin_check_in
        : null,
    organizer: resource.organizer_user?.blader_name || 'Unknown Organizer',
  }
}

function toPositiveInteger(value: unknown, fallback: number) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback
  }

  return Math.trunc(parsed)
}

function firstError(errors: Record<string, string[]>, field: string) {
  const value = errors[field]
  if (!value || value.length === 0) {
    return null
  }

  return value[0]
}

function FieldErrorText({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return <p aria-live="polite" className="mt-1 text-xs text-[#f2b36f]">{message}</p>
}

function TournamentCard({
  item,
  returnTo,
}: {
  item: TournamentRow
  returnTo: string
}) {
  return (
    <CardInset className="border-white/8 p-3 transition hover:border-bleyd-accent/30">
      <div className="grid gap-2.5 md:grid-cols-[1.8fr_1fr_1fr_0.8fr_auto] md:items-center">
        <div>
          <div className="flex items-start gap-3">
            <div className="hidden h-14 w-24 shrink-0 overflow-hidden rounded-sm border border-white/10 bg-black/30 md:block">
              <TournamentBanner
                url={item.bannerUrl}
                alt=""
                width={192}
                height={112}
                imgClassName="h-full w-full object-cover"
                loading="lazy"
                placeholder={
                  <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold uppercase tracking-[0.08em] text-white/45">
                    No Banner
                  </div>
                }
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-white/92">
                  {item.title}
                </p>
                {item.viewerPlayerId !== null ? (
                  <span className="shrink-0 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent">
                    Joined
                  </span>
                ) : null}
                {item.isPrivate ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-amber-400/45 bg-amber-300/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-200">
                    <Lock className="size-3" aria-hidden="true" />
                    Private
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-bleyd-accent/45 bg-bleyd-accent/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent">
                    <Globe2 className="size-3" aria-hidden="true" />
                    Public
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] uppercase tracking-[0.1em] text-bleyd-accent/80">
                {item.formatLabel}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.1em] text-white/55">
                Bladers: {formatPlayerCap(item.playersCount, item.maxPlayers)}
              </p>
              <p
                className={`mt-1 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                  item.feeLabel === 'Free' ? 'text-bleyd-accent/80' : 'text-[#f2b36f]'
                }`}
              >
                {item.feeLabel === 'Free' ? 'Free entry' : `Fee: ${item.feeLabel}`}
              </p>
              <div className="mt-2 grid gap-1.5 text-xs text-white/58 md:hidden">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
                  <span>
                    {item.dateLabel}
                    {item.timeLabel !== 'TBA' ? ` • ${item.timeLabel}` : ''}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                  {item.city}
                </span>
                <span className="truncate text-white/48">{item.organizer}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="hidden text-sm text-white/70 md:block">{item.city}</div>
        <div className="hidden md:block">
          <div className="inline-flex items-start gap-1.5 text-sm text-white/70">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-bleyd-accent/80" aria-hidden="true" />
            <span className="leading-5">
              {item.dateLabel}
              {item.timeLabel !== 'TBA' ? ` • ${item.timeLabel}` : ''}
            </span>
          </div>
        </div>
        <div className="hidden text-sm text-white/70 md:block">{item.organizer}</div>
        <div className="flex justify-start md:justify-end">
          <Link
            to={routePaths.tournamentDetail(item.id)}
            state={{ tournamentListReturnTo: returnTo }}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/30 bg-black/15 px-3 text-xs font-semibold text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
          >
            Open
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </CardInset>
  )
}

export function EventsPage() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const listState = parseTournamentListState(searchParams)
  const {
    page: currentPage,
    scope: activeTab,
    search: searchQuery,
    sort: visibleSortMode,
    locationFilter,
  } = listState
  const authSession = useAppSelector((state) => state.auth)
  const canCreateTournament = authSession.capabilities.can_create_tournament
  const freeTournamentCreationsRemaining = Math.max(
    0,
    authSession.capabilities.free_tournament_creations_remaining ?? 0,
  )
  const hasFreeTournamentQuota = canCreateTournament && freeTournamentCreationsRemaining > 0
  const canRequestOrganizerRole =
    !canCreateTournament && authSession.capabilities.can_request_organizer
  const hasPendingOrganizerRequest =
    !canCreateTournament && authSession.capabilities.has_pending_organizer_request
  const [tournaments, setTournaments] = useState<TournamentRow[]>([])
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(true)
  const [tournamentsError, setTournamentsError] = useState<string | null>(null)
  const [paginationMeta, setPaginationMeta] = useState<{
    currentPage: number
    lastPage: number
    total: number
  }>({
    currentPage,
    lastPage: 1,
    total: 0,
  })
  const [reloadKey, setReloadKey] = useState(0)
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false)
  const [isCancellingRequest, setIsCancellingRequest] = useState(false)
  const [isOrganizerRequestModalOpen, setIsOrganizerRequestModalOpen] = useState(false)
  const [organizerIdFrontImage, setOrganizerIdFrontImage] = useState<File | null>(null)
  const [organizerIdBackImage, setOrganizerIdBackImage] = useState<File | null>(null)
  const [organizerRequestFieldErrors, setOrganizerRequestFieldErrors] = useState<
    Record<string, string[]>
  >({})
  const [requestFeedback, setRequestFeedback] = useState<{
    tone: 'accent' | 'warning'
    message: string
  } | null>(null)
  const updateListState = useCallback((patch: TournamentListStatePatch, replace = false) => {
    setSearchParams(
      (current) => updateTournamentListSearchParams(current, patch),
      { replace },
    )
  }, [setSearchParams])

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

        dispatch(syncProfileSuccess({
          account: refreshedProfile.account,
          activeProfile: refreshedProfile.active_profile,
          profiles: refreshedProfile.profiles,
          user: refreshedProfile.user,
        }))
      } catch {
        // Keep existing UI state when profile refresh fails.
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [authSession.isAuthenticated, authSession.userId, canCreateTournament, dispatch])

  useEffect(() => {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      void (async () => {
        setIsLoadingTournaments(true)
        setTournamentsError(null)

        try {
          const params = new URLSearchParams({
            scope: activeTab,
            page: String(currentPage),
            per_page: '10',
            sort_by: 'starts_at',
            sort_dir: 'asc',
          })

          const trimmedSearch = searchQuery.trim()
          if (trimmedSearch) {
            params.set('search', trimmedSearch)
          }

          if (locationFilter.regionId) {
            params.set('region_id', String(locationFilter.regionId))
          }
          if (locationFilter.provinceId) {
            params.set('province_id', String(locationFilter.provinceId))
          }
          if (locationFilter.cityId) {
            params.set('city_id', String(locationFilter.cityId))
          }

          const response = await apiRequest<DataEnvelope<TournamentResource[]>>(
            `/tournaments?${params.toString()}`,
            {
              signal: controller.signal,
              token: authSession.token,
            },
          )

          setTournaments((response.data ?? []).map(toTournamentRow))
          const nextCurrentPage = toPositiveInteger(response.meta?.current_page, currentPage)
          const nextLastPage = toPositiveInteger(response.meta?.last_page, 1)
          const nextTotal = Math.max(0, Math.trunc(Number(response.meta?.total ?? 0)))

          setPaginationMeta({
            currentPage: nextCurrentPage,
            lastPage: nextLastPage,
            total: Number.isFinite(nextTotal) ? nextTotal : 0,
          })

          if (nextCurrentPage !== currentPage) {
            updateListState({ page: nextCurrentPage }, true)
          }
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
  }, [
    activeTab,
    authSession.token,
    authSession.userId,
    currentPage,
    reloadKey,
    searchQuery,
    locationFilter.regionId,
    locationFilter.provinceId,
    locationFilter.cityId,
    updateListState,
  ])

  const isAuthenticated = authSession.isAuthenticated

  const availableTabs: Array<{ id: TournamentTab; label: string }> = useMemo(
    () => [
      { id: 'upcoming', label: 'Upcoming' },
      { id: 'ongoing', label: 'Ongoing' },
      ...(canCreateTournament ? [{ id: 'your' as const, label: 'My Tournament' }] : []),
      ...(isAuthenticated
        ? [
            { id: 'joined' as const, label: 'Joined' },
            { id: 'joined_history' as const, label: 'Joined History' },
          ]
        : []),
      ...(canCreateTournament
        ? [{ id: 'organizer_history' as const, label: 'Your History' }]
        : []),
    ],
    [canCreateTournament, isAuthenticated],
  )

  useEffect(() => {
    if (!availableTabs.some((tab) => tab.id === activeTab)) {
      updateListState({ scope: 'upcoming', page: 1 }, true)
    }
  }, [activeTab, availableTabs, updateListState])

  const emptyMessageByTab: Record<TournamentTab, string> = {
    upcoming: 'No upcoming tournaments found.',
    ongoing: 'No ongoing tournaments right now.',
    your: 'You have no active tournaments.',
    joined: 'You have not joined any active tournaments.',
    joined_history: 'No joined tournament history yet.',
    organizer_history: 'No organizer tournament history yet.',
  }

  const canGoToPreviousPage = paginationMeta.currentPage > 1
  const canGoToNextPage = paginationMeta.currentPage < paginationMeta.lastPage
  const orderedTournaments = useMemo(() => {
    if (visibleSortMode === 'starts_at') {
      return tournaments
    }

    return [...tournaments].sort((left, right) => (
      tournamentListCollator.compare(left.city, right.city) ||
      tournamentListCollator.compare(left.title, right.title)
    ))
  }, [tournaments, visibleSortMode])

  async function handleRequestOrganizerAccess() {
    if (!canRequestOrganizerRole || isSubmittingRequest) {
      return
    }

    if (!(organizerIdFrontImage instanceof File)) {
      setOrganizerRequestFieldErrors({
        ...(organizerIdFrontImage ? {} : { id_front_image: ['Front ID image is required.'] }),
      })
      setRequestFeedback({
        tone: 'warning',
        message: 'Select the front ID image before submitting.',
      })
      return
    }

    setIsSubmittingRequest(true)
    setRequestFeedback(null)
    setOrganizerRequestFieldErrors({})

    try {
      const response = await createOrganizerRequest(organizerIdFrontImage, organizerIdBackImage)
      setRequestFeedback({
        tone: 'accent',
        message: response.message || 'Organizer request submitted successfully.',
      })
      setOrganizerIdFrontImage(null)
      setOrganizerIdBackImage(null)
      setIsOrganizerRequestModalOpen(false)

      try {
        const refreshedProfile = await refreshAuthProfile()
        dispatch(syncProfileSuccess({
          account: refreshedProfile.account,
          activeProfile: refreshedProfile.active_profile,
          profiles: refreshedProfile.profiles,
          user: refreshedProfile.user,
        }))
      } catch {
        // Keep the success state even when profile re-sync fails.
      }
    } catch (error) {
      const message =
        error instanceof AuthApiError
          ? error.message
          : 'Unable to submit organizer request right now.'

      if (error instanceof AuthApiError) {
        setOrganizerRequestFieldErrors(error.fieldErrors)
      }

      setRequestFeedback({
        tone: 'warning',
        message,
      })
    } finally {
      setIsSubmittingRequest(false)
    }
  }

  async function handleCancelOrganizerRequest() {
    const requestId = authSession.capabilities.pending_organizer_request_id
    if (!requestId || isCancellingRequest) {
      return
    }

    setIsCancellingRequest(true)
    setRequestFeedback(null)

    try {
      await cancelOrganizerRequest(requestId)
      setRequestFeedback({
        tone: 'accent',
        message: 'Organizer request cancelled.',
      })

      try {
        const refreshedProfile = await refreshAuthProfile()
        dispatch(syncProfileSuccess({
          account: refreshedProfile.account,
          activeProfile: refreshedProfile.active_profile,
          profiles: refreshedProfile.profiles,
          user: refreshedProfile.user,
        }))
      } catch {
        // Keep success state even when profile re-sync fails.
      }
    } catch (error) {
      const message =
        error instanceof AuthApiError
          ? error.message
          : 'Unable to cancel organizer request right now.'

      setRequestFeedback({
        tone: 'warning',
        message,
      })
    } finally {
      setIsCancellingRequest(false)
    }
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell>
        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <div className="space-y-3">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-white/8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="size-4 text-bleyd-accent" aria-hidden="true" />
                        <CardTitle className="text-sm sm:text-base">Tournaments</CardTitle>
                        <Badge tone="accent">{paginationMeta.total} total</Badge>
                        {hasFreeTournamentQuota ? (
                          <Badge tone="warning">
                            {freeTournamentCreationsRemaining} free tournaments
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-white/55">
                        Browse and join tournaments.
                      </p>
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                      {canCreateTournament ? (
                        <Link
                          to={routePaths.tournamentCreate}
                          className="inline-flex h-9 items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent px-3 text-xs font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Create Tournament
                        </Link>
                      ) : null}
                      {!canCreateTournament && canRequestOrganizerRole ? (
                        <>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="inline-flex h-9 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/10 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent transition hover:border-bleyd-accent/75 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                              >
                                Request organizer
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="border-white/12 bg-[#0e1117] text-white"
                            >
                              <DropdownMenuItem
                                className="cursor-pointer text-sm text-white hover:text-bleyd-accent"
                                onSelect={(event) => {
                                  event.preventDefault()
                                  setIsOrganizerRequestModalOpen(true)
                                }}
                              >
                                Submit organizer request
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <Dialog
                            open={isOrganizerRequestModalOpen}
                            onOpenChange={(open) => {
                              setIsOrganizerRequestModalOpen(open)
                              if (!open) {
                                setOrganizerIdFrontImage(null)
                                setOrganizerIdBackImage(null)
                                setOrganizerRequestFieldErrors({})
                              }
                            }}
                          >
                            <DialogContent
                              className="border-white/12 bg-[#0e1117] text-white sm:max-w-md"
                              aria-describedby={undefined}
                            >
                              <DialogHeader>
                                <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                                  Organizer Request
                                </DialogTitle>
                              </DialogHeader>
                              <form
                                className="space-y-3"
                                onSubmit={(event) => {
                                  event.preventDefault()
                                  void handleRequestOrganizerAccess()
                                }}
                              >
                                <div>
                                  <label
                                    htmlFor="organizer-id-front-image"
                                    className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/62"
                                  >
                                    ID Front (Required)
                                  </label>
                                  <Input
                                    id="organizer-id-front-image"
                                    name="id_front_image"
                                    type="file"
                                    accept="image/*"
                                    className="h-9 border-white/14 bg-black/35 text-xs text-white file:mr-2 file:rounded-sm file:border-0 file:bg-bleyd-accent/20 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                                    onChange={(event) => {
                                      setOrganizerIdFrontImage(event.target.files?.[0] ?? null)
                                      setOrganizerRequestFieldErrors((current) => {
                                        if (!current.id_front_image) {
                                          return current
                                        }

                                        const next = { ...current }
                                        delete next.id_front_image
                                        return next
                                      })
                                    }}
                                  />
                                  <FieldErrorText
                                    message={firstError(organizerRequestFieldErrors, 'id_front_image')}
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor="organizer-id-back-image"
                                    className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/62"
                                  >
                                    ID Back (Optional)
                                  </label>
                                  <Input
                                    id="organizer-id-back-image"
                                    name="id_back_image"
                                    type="file"
                                    accept="image/*"
                                    className="h-9 border-white/14 bg-black/35 text-xs text-white file:mr-2 file:rounded-sm file:border-0 file:bg-bleyd-accent/20 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                                    onChange={(event) => {
                                      setOrganizerIdBackImage(event.target.files?.[0] ?? null)
                                      setOrganizerRequestFieldErrors((current) => {
                                        if (!current.id_back_image) {
                                          return current
                                        }

                                        const next = { ...current }
                                        delete next.id_back_image
                                        return next
                                      })
                                    }}
                                  />
                                  <FieldErrorText
                                    message={firstError(organizerRequestFieldErrors, 'id_back_image')}
                                  />
                                </div>
                                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                  <Button
                                    type="button"
                                    variant="muted"
                                    size="sm"
                                    onClick={() => setIsOrganizerRequestModalOpen(false)}
                                    disabled={isSubmittingRequest}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    type="submit"
                                    variant="outline"
                                    size="sm"
                                    disabled={isSubmittingRequest}
                                  >
                                    {isSubmittingRequest ? 'Submitting…' : 'Submit request'}
                                  </Button>
                                </div>
                              </form>
                            </DialogContent>
                          </Dialog>
                        </>
                      ) : null}
                      {!canCreateTournament && hasPendingOrganizerRequest ? (
                        <button
                          type="button"
                          onClick={handleCancelOrganizerRequest}
                          disabled={isCancellingRequest}
                          className="inline-flex h-9 items-center justify-center rounded-sm border border-white/18 bg-black/20 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70 transition hover:border-[#f2b36f]/50 hover:bg-[#f2b36f]/10 hover:text-[#f2b36f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2b36f]/60 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isCancellingRequest ? 'Cancelling…' : 'Cancel request'}
                        </button>
                      ) : null}
                      <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-64">
                        <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                        <input
                          type="search"
                          aria-label="Search tournaments"
                          name="tournament-search"
                          autoComplete="off"
                          placeholder="Search tournaments…"
                          value={searchQuery}
                          onChange={(event) => {
                            updateListState({ search: event.target.value, page: 1 }, true)
                          }}
                          className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                        />
                      </label>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-sm border border-white/10 bg-black/20 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                          >
                            {visibleSortMode === 'starts_at'
                              ? 'Soonest start'
                              : 'City A-Z (page)'}
                            <ChevronDown className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="border-white/12 bg-[#0e1117] text-white"
                        >
                          <DropdownMenuRadioGroup
                            value={visibleSortMode}
                            onValueChange={(value) => {
                              updateListState({
                                sort: value === 'city' ? 'city' : 'starts_at',
                              }, true)
                            }}
                          >
                            <DropdownMenuRadioItem value="starts_at">
                              Soonest start
                            </DropdownMenuRadioItem>
                            <DropdownMenuRadioItem value="city">
                              City A-Z (visible results)
                            </DropdownMenuRadioItem>
                          </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-3">
                  <div className="flex flex-wrap gap-2 border-b border-white/8 pb-2">
                    {availableTabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={activeTab === tab.id}
                        onClick={() => {
                          updateListState({ scope: tab.id, page: 1 })
                        }}
                        className={cn(
                          'inline-flex h-8 items-center justify-center rounded-sm border px-3 text-[11px] font-semibold uppercase tracking-[0.12em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                          activeTab === tab.id
                            ? 'border-bleyd-accent/80 bg-bleyd-accent/20 text-bleyd-accent'
                            : 'border-white/15 bg-black/20 text-white/70 hover:border-white/30 hover:text-white',
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <LocationFilter
                    value={locationFilter}
                    onChange={(next) => {
                      updateListState({ locationFilter: next, page: 1 }, true)
                    }}
                    className="border-b border-white/8 pb-2"
                  />
                  <div className="hidden grid-cols-[1.8fr_1fr_1fr_0.8fr_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
                    <span>Title</span>
                    <span>City</span>
                    <span>Start</span>
                    <span>Organizer</span>
                    <span className="text-right">Action</span>
                  </div>
                  {isLoadingTournaments ? (
                    <CardInset className="border-white/8 px-3 py-5">
                      <p className="text-xs text-white/65">Loading tournaments…</p>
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
                        {emptyMessageByTab[activeTab]}
                      </p>
                    </CardInset>
                  ) : (
                    orderedTournaments.map((item) => (
                      <TournamentCard
                        key={item.id}
                        item={item}
                        returnTo={`${location.pathname}${location.search}`}
                      />
                    ))
                  )}
                  {!isLoadingTournaments && !tournamentsError ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2">
                      <p className="text-xs text-white/60">
                        Page {paginationMeta.currentPage} of {paginationMeta.lastPage}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="muted"
                          size="sm"
                          onClick={() => {
                            updateListState({ page: Math.max(1, currentPage - 1) })
                          }}
                          disabled={!canGoToPreviousPage}
                        >
                          <ChevronLeft className="size-3.5" aria-hidden="true" />
                          Prev
                        </Button>
                        <Button
                          variant="muted"
                          size="sm"
                          onClick={() => {
                            updateListState({ page: currentPage + 1 })
                          }}
                          disabled={!canGoToNextPage}
                        >
                          Next
                          <ChevronRight className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  {requestFeedback ? (
                    <CardInset className="border-white/8 px-3 py-2">
                      <p
                        className={cn(
                          'text-xs',
                          requestFeedback.tone === 'accent'
                            ? 'text-bleyd-accent'
                            : 'text-[#f2b36f]',
                        )}
                      >
                        {requestFeedback.message}
                      </p>
                    </CardInset>
                  ) : null}
                </CardContent>
              </Card>
            </div>
        </section>
      </AuthenticatedPageShell>
    </MainLayout>
  )
}

export default EventsPage
