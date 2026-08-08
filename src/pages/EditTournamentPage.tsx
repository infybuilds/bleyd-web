import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarPlus2, Globe2, Lock } from 'lucide-react'

import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { MainLayout } from '../components/layouts/MainLayout'
import {
  fetchCities,
  fetchProvinces,
  fetchRegions,
  type AuthLocationOption,
} from '../features/auth/services/authService'
import { canSuperviseTournaments, getAccountOwnerUserId } from '../features/auth/policies/authPolicy'
import { apiAxios } from '../services/http/axiosClient'
import { apiRequest } from '../services/http/client'
import { routePaths } from '../routes/route-paths'
import { resolveApiErrorMessage } from '../utils/resolve-api-error-message'
import { useAppSelector } from '../store/hooks'

type TournamentResource = {
  id: number | string
  slug?: string | null
  title?: string | null
  description?: string | null
  status?: string | null
  visibility?: 'public' | 'private' | null
  starts_at?: string | null
  ends_at?: string | null
  organizer_user_id?: number | null
  has_placement_matches?: boolean | null
  auto_assign_stations?: boolean | null
  format?: { name?: string | null } | null
  type?: { name?: string | null } | null
  registration?: {
    fee_type?: string | null
    fee_amount?: string | null
    require_payment?: boolean | null
    require_check_in?: boolean
    check_in_duration?: number | null
    check_in_admin_only?: boolean
    is_tentative?: boolean
  } | null
  region?: { id?: number | null } | null
  province?: { id?: number | null } | null
  city?: { id?: number | null } | null
  region_id?: number | null
  province_id?: number | null
  city_id?: number | null
}

type DataEnvelope<T> = { data: T }
type TournamentVisibility = 'public' | 'private'

type TournamentEditSnapshot = {
  title: string
  slug: string
  description: string
  visibility: TournamentVisibility
  regionId: string
  provinceId: string
  cityId: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  isTentative: boolean
  feeType: 'free' | 'paid'
  feeAmount: string
  requireCheckIn: boolean
  checkInDuration: string
  checkInAdminOnly: boolean
  hasPlacementMatches: boolean
  autoAssignStations: boolean
}

const EDITABLE_STATUSES = ['draft', 'registration_open']

function normalizeStatusKey(raw?: string | null) {
  if (!raw) return ''
  return raw.toLowerCase().trim().replace(/[-\s]+/g, '_')
}

function toSlug(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  const noProtocol = value.replace(/^https?:\/\//i, '')
  const noDomain = noProtocol.replace(/^www\./i, '').replace(/^bleyd\.ph\/?/i, '')
  const noLeadingSlash = noDomain.replace(/^\/+/, '')
  const candidate = noLeadingSlash.split('/').filter(Boolean).pop() ?? noLeadingSlash
  return candidate
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function parseDateTimeToInputs(isoString?: string | null): { date: string; time: string } {
  if (!isoString) return { date: '', time: '' }
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return { date: '', time: '' }
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return { date, time }
}

function formatDictionaryLabel(raw?: string | null) {
  const value = raw?.trim()
  if (!value) {
    return 'Not configured'
  }

  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

export function EditTournamentPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>()
  const navigate = useNavigate()
  const authSession = useAppSelector((state) => state.auth)
  const accountOwnerUserId = getAccountOwnerUserId(authSession, { requireAccountProfile: true })
  const canSupervise = canSuperviseTournaments(authSession)

  const [isLoadingTournament, setIsLoadingTournament] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tournament, setTournament] = useState<TournamentResource | null>(null)

  // Form fields
  const [title, setTitle] = useState('')
  const [urlSegment, setUrlSegment] = useState('')
  const [description, setDescription] = useState('')
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [visibility, setVisibility] = useState<TournamentVisibility>('public')
  const [initialFormSnapshot, setInitialFormSnapshot] = useState<TournamentEditSnapshot | null>(null)
  const [regionId, setRegionId] = useState('')
  const [provinceId, setProvinceId] = useState('')
  const [cityId, setCityId] = useState('')
  const [regionOptions, setRegionOptions] = useState<AuthLocationOption[]>([])
  const [provinceOptions, setProvinceOptions] = useState<AuthLocationOption[]>([])
  const [cityOptions, setCityOptions] = useState<AuthLocationOption[]>([])
  const [isLoadingRegions, setIsLoadingRegions] = useState(false)
  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false)
  const [isLoadingCities, setIsLoadingCities] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('')
  const [isTentative, setIsTentative] = useState(false)
  // PRD-27: the registration fee is now editable while the tournament is in its registration period.
  const [feeType, setFeeType] = useState<'free' | 'paid'>('free')
  const [feeAmount, setFeeAmount] = useState('')
  const [requireCheckIn, setRequireCheckIn] = useState(false)
  const [checkInDuration, setCheckInDuration] = useState('')
  const [checkInAdminOnly, setCheckInAdminOnly] = useState(true)
  const [hasPlacementMatches, setHasPlacementMatches] = useState(false)
  const [autoAssignStations, setAutoAssignStations] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const [initialRegionId, setInitialRegionId] = useState<string>('')
  const [initialProvinceId, setInitialProvinceId] = useState<string>('')
  const [initialCityId, setInitialCityId] = useState<string>('')

  const normalizedSlug = useMemo(() => toSlug(urlSegment), [urlSegment])
  const slugPreview = normalizedSlug ? `bleyd.ph/${normalizedSlug}` : 'bleyd.ph/<slug>'
  const tournamentFormatLabel = useMemo(() => {
    const typeName = tournament?.type?.name ?? null
    const formatName = tournament?.format?.name ?? null

    if (typeName && formatName) {
      return `${formatDictionaryLabel(typeName)} / ${formatDictionaryLabel(formatName)}`
    }

    return formatDictionaryLabel(formatName ?? typeName)
  }, [tournament])
  const statusKey = normalizeStatusKey(tournament?.status)
  const isEditable = EDITABLE_STATUSES.includes(statusKey)
  const currentFormSnapshot = useMemo<TournamentEditSnapshot>(() => ({
    title: title.trim(),
    slug: normalizedSlug,
    description: description.trim(),
    visibility,
    regionId,
    provinceId,
    cityId,
    startDate,
    startTime,
    endDate,
    endTime,
    isTentative,
    feeType,
    feeAmount: feeType === 'paid' ? feeAmount.trim() : '',
    requireCheckIn,
    checkInDuration: requireCheckIn ? checkInDuration.trim() : '',
    checkInAdminOnly: requireCheckIn ? checkInAdminOnly : false,
    hasPlacementMatches,
    autoAssignStations,
  }), [
    autoAssignStations,
    checkInAdminOnly,
    checkInDuration,
    cityId,
    description,
    endDate,
    endTime,
    feeAmount,
    feeType,
    hasPlacementMatches,
    isTentative,
    normalizedSlug,
    provinceId,
    regionId,
    requireCheckIn,
    startDate,
    startTime,
    title,
    visibility,
  ])
  const hasFormChanges = initialFormSnapshot !== null && (
    JSON.stringify(currentFormSnapshot) !== JSON.stringify(initialFormSnapshot)
    || bannerFile !== null
  )
  const visibilityHasChanged = initialFormSnapshot !== null
    && currentFormSnapshot.visibility !== initialFormSnapshot.visibility
  const feeSettingsChanged = initialFormSnapshot !== null && (
    currentFormSnapshot.feeType !== initialFormSnapshot.feeType
    || currentFormSnapshot.feeAmount !== initialFormSnapshot.feeAmount
  )
  const registrationSettingsChanged = initialFormSnapshot !== null && (
    feeSettingsChanged
    || currentFormSnapshot.requireCheckIn !== initialFormSnapshot.requireCheckIn
    || currentFormSnapshot.checkInDuration !== initialFormSnapshot.checkInDuration
    || currentFormSnapshot.checkInAdminOnly !== initialFormSnapshot.checkInAdminOnly
    || currentFormSnapshot.isTentative !== initialFormSnapshot.isTentative
    || currentFormSnapshot.startDate !== initialFormSnapshot.startDate
    || currentFormSnapshot.startTime !== initialFormSnapshot.startTime
  )
  const canSaveChanges = isEditable ? hasFormChanges : visibilityHasChanged

  // Load tournament data
  useEffect(() => {
    if (!idOrSlug) {
      setLoadError('Tournament ID is missing.')
      setIsLoadingTournament(false)
      return
    }

    const controller = new AbortController()
    setIsLoadingTournament(true)
    setLoadError(null)

    void (async () => {
      try {
        const response = await apiRequest<DataEnvelope<TournamentResource>>(
          `/tournaments/${idOrSlug}`,
          { signal: controller.signal, token: authSession.token },
        )

        const data = response.data
        setTournament(data)

        // Guard: only the organizer owner or a supervisor (PRD-36) may edit settings.
        const organizerId = data?.organizer_user_id ?? null
        const isOrganizer = Boolean(
          authSession.isAuthenticated &&
            accountOwnerUserId &&
            organizerId &&
            accountOwnerUserId === organizerId,
        )

        if (!isOrganizer && !canSupervise) {
          navigate(routePaths.tournamentDetail(idOrSlug), { replace: true })
          return
        }

        // Pre-populate form fields
        setTitle(data.title?.trim() ?? '')
        setUrlSegment(data.slug?.trim() ?? '')
        setDescription(data.description?.trim() ?? '')
        setVisibility(data.visibility === 'private' ? 'private' : 'public')

        setFeeType(data.registration?.fee_type === 'paid' ? 'paid' : 'free')
        setFeeAmount(
          data.registration?.fee_amount != null ? String(Number(data.registration.fee_amount)) : '',
        )
        setRequireCheckIn(data.registration?.require_check_in === true)
        setCheckInAdminOnly(data.registration?.check_in_admin_only !== false)
        setIsTentative(data.registration?.is_tentative === true)
        setHasPlacementMatches(data.has_placement_matches === true)
        setAutoAssignStations(data.auto_assign_stations === true)

        const duration = data.registration?.check_in_duration
        if (duration && duration > 0) {
          setCheckInDuration(String(duration))
        }

        const { date, time } = parseDateTimeToInputs(data.starts_at)
        setStartDate(date)
        setStartTime(time)
        const { date: endDateValue, time: endTimeValue } = parseDateTimeToInputs(data.ends_at)
        setEndDate(endDateValue)
        setEndTime(endTimeValue)

        const rId = String(data.region_id ?? data.region?.id ?? '')
        const pId = String(data.province_id ?? data.province?.id ?? '')
        const cId = String(data.city_id ?? data.city?.id ?? '')
        setInitialRegionId(rId)
        setInitialProvinceId(pId)
        setInitialCityId(cId)
        setRegionId(rId)
        setProvinceId(pId)
        setCityId(cId)
        setInitialFormSnapshot({
          title: data.title?.trim() ?? '',
          slug: toSlug(data.slug?.trim() ?? ''),
          description: data.description?.trim() ?? '',
          visibility: data.visibility === 'private' ? 'private' : 'public',
          regionId: rId,
          provinceId: pId,
          cityId: cId,
          startDate: date,
          startTime: time,
          endDate: endDateValue,
          endTime: endTimeValue,
          isTentative: data.registration?.is_tentative === true,
          feeType: data.registration?.fee_type === 'paid' ? 'paid' : 'free',
          feeAmount: data.registration?.fee_type === 'paid' && data.registration?.fee_amount != null
            ? String(Number(data.registration.fee_amount))
            : '',
          requireCheckIn: data.registration?.require_check_in === true,
          checkInDuration: data.registration?.require_check_in === true && duration && duration > 0
            ? String(duration)
            : '',
          checkInAdminOnly: data.registration?.require_check_in === true
            && data.registration?.check_in_admin_only !== false,
          hasPlacementMatches: data.has_placement_matches === true,
          autoAssignStations: data.auto_assign_stations === true,
        })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof Error) {
          setLoadError(error.message || 'Unable to load tournament.')
        } else {
          setLoadError('Unable to load tournament.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingTournament(false)
        }
      }
    })()

    return () => { controller.abort() }
  }, [accountOwnerUserId, authSession.isAuthenticated, authSession.token, canSupervise, idOrSlug, navigate])

  // Load regions
  useEffect(() => {
    let ignore = false
    setIsLoadingRegions(true)
    setLocationError(null)

    void fetchRegions()
      .then((options) => {
        if (ignore) return
        setRegionOptions(options)
      })
      .catch((error) => {
        if (ignore) return
        setLocationError(resolveApiErrorMessage(error))
        setRegionOptions([])
      })
      .finally(() => {
        if (!ignore) setIsLoadingRegions(false)
      })

    return () => { ignore = true }
  }, [])

  // Load provinces when regionId changes
  useEffect(() => {
    const parsedRegionId = Number(regionId)
    if (!Number.isFinite(parsedRegionId) || parsedRegionId <= 0) {
      setProvinceOptions([])
      setCityOptions([])
      if (regionId !== initialRegionId) {
        setProvinceId('')
        setCityId('')
      }
      return
    }

    let ignore = false
    setIsLoadingProvinces(true)
    setLocationError(null)

    void fetchProvinces(parsedRegionId)
      .then((options) => {
        if (ignore) return
        setProvinceOptions(options)
        if (regionId === initialRegionId) {
          setProvinceId(initialProvinceId)
        } else {
          setProvinceId('')
          setCityId('')
        }
      })
      .catch((error) => {
        if (ignore) return
        setLocationError(resolveApiErrorMessage(error))
        setProvinceOptions([])
      })
      .finally(() => {
        if (!ignore) setIsLoadingProvinces(false)
      })

    return () => { ignore = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionId])

  // Load cities when provinceId changes
  useEffect(() => {
    const parsedProvinceId = Number(provinceId)
    if (!Number.isFinite(parsedProvinceId) || parsedProvinceId <= 0) {
      setCityOptions([])
      if (provinceId !== initialProvinceId) {
        setCityId('')
      }
      return
    }

    let ignore = false
    setIsLoadingCities(true)
    setLocationError(null)

    void fetchCities(parsedProvinceId)
      .then((options) => {
        if (ignore) return
        setCityOptions(options)
        if (provinceId === initialProvinceId) {
          setCityId(initialCityId)
        } else {
          setCityId('')
        }
      })
      .catch((error) => {
        if (ignore) return
        setLocationError(resolveApiErrorMessage(error))
        setCityOptions([])
      })
      .finally(() => {
        if (!ignore) setIsLoadingCities(false)
      })

    return () => { ignore = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!idOrSlug || !authSession.token || !canSaveChanges) return

    const trimmedTitle = title.trim()
    if (isEditable && !trimmedTitle) {
      setSubmitError('Tournament name is required.')
      return
    }

    if (isSubmitting) return

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      if (!isEditable) {
        await apiRequest(`/tournaments/${idOrSlug}`, {
          method: 'PATCH',
          token: authSession.token,
          body: { visibility },
        })
        navigate(routePaths.tournamentDetail(idOrSlug), { replace: true })
        return
      }

      const payload: Record<string, unknown> = {
        title: trimmedTitle,
        has_placement_matches: hasPlacementMatches,
        auto_assign_stations: autoAssignStations,
        visibility,
      }

      const trimmedDescription = description.trim()
      payload.description = trimmedDescription
      payload.slug = normalizedSlug

      const parsedRegionId = Number.parseInt(regionId, 10)
      const parsedProvinceId = Number.parseInt(provinceId, 10)
      const parsedCityId = Number.parseInt(cityId, 10)

      payload.region_id = Number.isFinite(parsedRegionId) && parsedRegionId > 0 ? parsedRegionId : ''
      payload.province_id = Number.isFinite(parsedProvinceId) && parsedProvinceId > 0 ? parsedProvinceId : ''
      payload.city_id = Number.isFinite(parsedCityId) && parsedCityId > 0 ? parsedCityId : ''

      const trimmedStartDate = startDate.trim()
      const trimmedStartTime = startTime.trim()
      let startsAt: string | undefined

      if (trimmedStartDate || trimmedStartTime) {
        if (!trimmedStartDate || !trimmedStartTime) {
          setSubmitError('Start date and time are both required.')
          setIsSubmitting(false)
          return
        }

        const parsedStart = new Date(`${trimmedStartDate}T${trimmedStartTime}`)
        if (Number.isNaN(parsedStart.getTime())) {
          setSubmitError('Start date and time is invalid.')
          setIsSubmitting(false)
          return
        }

        startsAt = parsedStart.toISOString()
        payload.starts_at = startsAt
      } else if (tournament?.starts_at) {
        payload.starts_at = ''
      }

      const trimmedEndDate = endDate.trim()
      const trimmedEndTime = endTime.trim()

      if (trimmedEndDate || trimmedEndTime) {
        if (!trimmedEndDate || !trimmedEndTime) {
          setSubmitError('End date and time are both required.')
          setIsSubmitting(false)
          return
        }

        const parsedEnd = new Date(`${trimmedEndDate}T${trimmedEndTime}`)
        if (Number.isNaN(parsedEnd.getTime())) {
          setSubmitError('End date and time is invalid.')
          setIsSubmitting(false)
          return
        }

        if (startsAt) {
          const parsedStart = new Date(startsAt)
          if (!Number.isNaN(parsedStart.getTime()) && parsedEnd.getTime() < parsedStart.getTime()) {
            setSubmitError('End date and time must be after the start date and time.')
            setIsSubmitting(false)
            return
          }
        }

        payload.ends_at = parsedEnd.toISOString()
      } else if (tournament?.ends_at) {
        payload.ends_at = ''
      }

      const formData = new FormData()
      Object.entries(payload).forEach(([key, value]) => {
        if (value === undefined || value === null) return
        if (typeof value === 'boolean') {
          formData.append(key, value ? '1' : '0')
        } else {
          formData.append(key, String(value))
        }
      })

      if (bannerFile instanceof File) {
        formData.append('banner', bannerFile)
      }

      // Use POST with _method override for multipart PATCH (Laravel convention)
      formData.append('_method', 'PATCH')
      await apiAxios.post(`/tournaments/${idOrSlug}`, formData)

      if (registrationSettingsChanged) {
        const registrationPayload: Record<string, unknown> = {
          registration_type: 'open_signup',
          require_check_in: requireCheckIn,
          check_in_duration: null,
          check_in_admin_only: requireCheckIn ? checkInAdminOnly : false,
          is_tentative: isTentative,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila',
          registration_start_at: startsAt ?? null,
        }

        if (feeSettingsChanged) {
          if (feeType === 'paid') {
            registrationPayload.fee_type = 'paid'
            registrationPayload.fee_amount = Number(feeAmount)
            registrationPayload.require_payment = true
          } else {
            registrationPayload.fee_type = 'free'
            registrationPayload.fee_amount = null
            registrationPayload.require_payment = false
          }
        }

        if (requireCheckIn) {
          const parsedDuration = Number.parseInt(checkInDuration, 10)
          if (Number.isFinite(parsedDuration) && parsedDuration > 0) {
            registrationPayload.check_in_duration = parsedDuration
          }
        }

        await apiAxios.patch(`/tournaments/${idOrSlug}/registrations`, registrationPayload)
      }

      navigate(routePaths.tournamentDetail(idOrSlug), { replace: true })
    } catch (error) {
      setSubmitError(resolveApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClass =
    'h-10 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60'
  const selectClass =
    'h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60'

  if (isLoadingTournament) {
    return (
      <MainLayout>
        <AuthenticatedPageShell>
          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
            <p className="text-sm text-white/65">Loading Tournament…</p>
          </section>
        </AuthenticatedPageShell>
      </MainLayout>
    )
  }

  if (loadError) {
    return (
      <MainLayout>
        <AuthenticatedPageShell>
          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
            <p className="text-sm text-[#f2b36f]">{loadError}</p>
            {idOrSlug ? (
              <Link
                to={routePaths.tournamentDetail(idOrSlug)}
                className="mt-3 inline-flex items-center gap-1 text-xs text-white/70 transition hover:text-white"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back to Tournament
              </Link>
            ) : null}
          </section>
        </AuthenticatedPageShell>
      </MainLayout>
    )
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell>
        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-bleyd-accent/90">
                <CalendarPlus2 className="size-4" aria-hidden="true" />
                <h1 className="font-display text-xl uppercase tracking-[0.1em] text-white sm:text-2xl">
                  Edit Tournament
                </h1>
              </div>
              {idOrSlug ? (
                <Link
                  to={routePaths.tournamentDetail(idOrSlug)}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-white/12 bg-black/30 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white/80 transition hover:border-white/25 hover:text-white"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Back to Tournament
                </Link>
              ) : null}
            </div>

            <div className="mt-4 space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                  Tournament Visibility
                </p>
                <p className="mt-1 text-[11px] leading-5 text-white/50">
                  This setting can be changed at any time, including while the tournament is ongoing.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['public', 'private'] as const).map((value) => {
                  const Icon = value === 'public' ? Globe2 : Lock

                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setVisibility(value)
                        setSubmitError(null)
                      }}
                      disabled={isSubmitting}
                      aria-pressed={visibility === value}
                      className={`inline-flex h-10 items-center justify-center gap-2 rounded-sm border text-xs font-semibold uppercase tracking-[0.1em] transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        visibility === value
                          ? 'border-bleyd-accent/60 bg-bleyd-accent/15 text-bleyd-accent'
                          : 'border-white/12 bg-white/5 text-white/60 hover:text-white/85'
                      }`}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {value}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] leading-5 text-white/50">
                Private tournaments are hidden from public lists and only available to organizers, supervisors, and registered or invited bladers.
              </p>
            </div>

            {!isEditable ? (
              <div className="mt-4 rounded-sm border border-[#f2b36f]/40 bg-[#f2b36f]/8 px-4 py-3 text-sm text-[#f2b36f]">
                This tournament is currently <strong>{tournament?.status ?? 'in a state'}</strong>. Other tournament settings are locked, but visibility remains editable above.
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className="mt-5 grid gap-6 xl:grid-cols-[1.15fr_1fr]"
            >
              <fieldset disabled={!isEditable || isSubmitting} className="contents">
                <div className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Tournament Name
                    </span>
                    <input
                      name="title"
                      autoComplete="off"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Enter tournament name…"
                      className={inputClass}
                      maxLength={255}
                      required
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Tournament URL
                    </span>
                    <input
                      name="slug"
                      autoComplete="off"
                      value={urlSegment}
                      onChange={(event) => setUrlSegment(event.target.value)}
                      placeholder="bleyd.ph/your-slug"
                      className={inputClass}
                      maxLength={120}
                    />
                    <p className="mt-1 text-[11px] text-white/50">{slugPreview}</p>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Description
                    </span>
                    <textarea
                      name="description"
                      autoComplete="off"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Add tournament details…"
                      rows={5}
                      className="w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 py-2 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Replace Banner Image
                    </span>
                    <input
                      name="banner"
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        setBannerFile(file)
                      }}
                      className={inputClass}
                    />
                    <p className="mt-1 text-[11px] text-white/50">
                      Optional. Leave blank to keep existing banner. PNG/JPG/WebP up to 5MB.
                    </p>
                    {bannerFile ? (
                      <p className="mt-1 text-[11px] text-white/60">{bannerFile.name}</p>
                    ) : null}
                  </label>

                  <div className="space-y-2 rounded-sm border border-white/10 bg-black/30 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Tournament Location
                    </p>
                    <div className="grid gap-2 lg:grid-cols-3">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                          Region
                        </span>
                        <select
                          name="region_id"
                          value={regionId}
                          onChange={(event) => setRegionId(event.target.value)}
                          disabled={isLoadingRegions}
                          className={selectClass}
                        >
                          <option value="">
                            {isLoadingRegions ? 'Loading Regions…' : 'Select region…'}
                          </option>
                          {regionOptions.map((option) => (
                            <option key={option.id} value={String(option.id)}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                          Province
                        </span>
                        <select
                          name="province_id"
                          value={provinceId}
                          onChange={(event) => setProvinceId(event.target.value)}
                          disabled={!regionId || isLoadingProvinces}
                          className={selectClass}
                        >
                          <option value="">
                            {isLoadingProvinces ? 'Loading Provinces…' : 'Select province…'}
                          </option>
                          {provinceOptions.map((option) => (
                            <option key={option.id} value={String(option.id)}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                          City
                        </span>
                        <select
                          name="city_id"
                          value={cityId}
                          onChange={(event) => setCityId(event.target.value)}
                          disabled={!provinceId || isLoadingCities}
                          className={selectClass}
                        >
                          <option value="">
                            {isLoadingCities ? 'Loading Cities…' : 'Select city…'}
                          </option>
                          {cityOptions.map((option) => (
                            <option key={option.id} value={String(option.id)}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    {locationError ? (
                      <p className="text-xs text-[#f2b36f]">{locationError}</p>
                    ) : null}
                  </div>

                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
                    <div>
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Registration Fee
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['free', 'paid'] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setFeeType(value)}
                            className={`inline-flex h-9 items-center justify-center rounded-sm border text-xs font-semibold uppercase tracking-[0.1em] transition disabled:cursor-not-allowed disabled:opacity-60 ${
                              feeType === value
                                ? 'border-bleyd-accent/60 bg-bleyd-accent/15 text-bleyd-accent'
                                : 'border-white/12 bg-white/5 text-white/60 hover:text-white/85'
                            }`}
                          >
                            {value === 'free' ? 'Free' : 'Paid'}
                          </button>
                        ))}
                      </div>
                      {feeType === 'paid' ? (
                        <label className="mt-2 block">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                            Fee amount (BZ)
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={feeAmount}
                            onChange={(event) => setFeeAmount(event.target.value)}
                            placeholder="0.00"
                            className={inputClass}
                          />
                        </label>
                      ) : null}
                      <p className="mt-2 text-[11px] text-white/50">
                        Changing the fee applies to new registrations only; players who already paid keep their original fee.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tournament Start
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                              Date
                            </span>
                            <input
                              name="starts_at_date"
                              autoComplete="off"
                              type="date"
                              value={startDate}
                              onChange={(event) => setStartDate(event.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                              Time
                            </span>
                            <input
                              name="starts_at_time"
                              autoComplete="off"
                              type="time"
                              value={startTime}
                              onChange={(event) => setStartTime(event.target.value)}
                              className={inputClass}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tournament End
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                              Date
                            </span>
                            <input
                              name="ends_at_date"
                              autoComplete="off"
                              type="date"
                              value={endDate}
                              onChange={(event) => setEndDate(event.target.value)}
                              className={inputClass}
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                              Time
                            </span>
                            <input
                              name="ends_at_time"
                              autoComplete="off"
                              type="time"
                              value={endTime}
                              onChange={(event) => setEndTime(event.target.value)}
                              className={inputClass}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-white/78">
                      <input
                        name="is_tentative"
                        type="checkbox"
                        checked={isTentative}
                        onChange={(event) => setIsTentative(event.target.checked)}
                        className="rounded border-white/20 bg-black/30 accent-bleyd-accent"
                      />
                      Mark start time as tentative
                    </label>
                  </div>

                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Check-In
                    </p>
                    <label className="flex items-center gap-2 text-sm text-white/78">
                      <input
                        name="require_check_in"
                        type="checkbox"
                        checked={requireCheckIn}
                        onChange={(event) => setRequireCheckIn(event.target.checked)}
                        className="rounded border-white/20 bg-black/30 accent-bleyd-accent"
                      />
                      Require check-in
                    </label>
                    {requireCheckIn ? (
                      <div className="space-y-2 pl-5">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                            Check-in window (minutes before start)
                          </span>
                          <input
                            name="check_in_duration"
                            autoComplete="off"
                            type="number"
                            min={1}
                            value={checkInDuration}
                            onChange={(event) => setCheckInDuration(event.target.value)}
                            placeholder="e.g. 30…"
                            className={inputClass}
                          />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-white/78">
                          <input
                            name="check_in_admin_only"
                            type="checkbox"
                            checked={checkInAdminOnly}
                            onChange={(event) => setCheckInAdminOnly(event.target.checked)}
                            className="rounded border-white/20 bg-black/30 accent-bleyd-accent"
                          />
                          Organizer must confirm check-in
                        </label>
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Tournament Format
                      </p>
                      <span
                        className="inline-flex size-7 items-center justify-center rounded-full border border-white/12 bg-black/20 text-white/58"
                        title="Locked after creation"
                      >
                        <Lock className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">Locked after creation</span>
                      </span>
                    </div>
                    <div>
                      <div className="rounded-sm border border-white/12 bg-black/20 px-3 py-2 text-sm text-white/88">
                        {tournamentFormatLabel}
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-white/78">
                      <input
                        name="has_placement_matches"
                        type="checkbox"
                        checked={hasPlacementMatches}
                        onChange={(event) => setHasPlacementMatches(event.target.checked)}
                        className="rounded border-white/20 bg-black/30 accent-bleyd-accent"
                      />
                      Include placement matches (3rd place, etc.)
                    </label>
                    <div className="space-y-1 rounded-sm border border-white/10 bg-black/25 px-3 py-2.5">
                      <label className="flex items-center gap-2 text-sm text-white/78">
                        <input
                          name="auto_assign_stations"
                          type="checkbox"
                          checked={autoAssignStations}
                          onChange={(event) => setAutoAssignStations(event.target.checked)}
                          className="rounded border-white/20 bg-black/30 accent-bleyd-accent"
                        />
                        Enable automatic station assignment
                      </label>
                      <p className="text-[11px] leading-5 text-white/50">
                        Saves the station assignment preference for tournament flows that support automatic placement.
                      </p>
                    </div>
                  </div>

                </div>
              </fieldset>
              <div className="space-y-3 xl:col-span-2">
                {submitError ? (
                  <p className="text-sm text-[#f2b36f]">{submitError}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={!canSaveChanges || isSubmitting}
                  className="inline-flex h-10 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent px-4 text-sm font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:border-white/15 disabled:bg-white/8 disabled:text-white/35 disabled:shadow-none"
                >
                  {isSubmitting ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
        </section>
      </AuthenticatedPageShell>
    </MainLayout>
  )
}

export default EditTournamentPage
