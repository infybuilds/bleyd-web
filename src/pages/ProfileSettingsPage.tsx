import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, Lock, Loader2 } from 'lucide-react'

import logoOnly from '../assets/branding/logo-only.png'
import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Badge } from '../components/ui/badge'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '../components/ui/tooltip'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { Input } from '../components/ui/input'
import {
  AuthApiError,
  cancelParentRequest,
  createParentRequest,
  fetchAuthProfile,
  fetchCities,
  fetchProvinces,
  fetchRegions,
  refreshAuthProfile,
  updateAuthProfile,
  type AuthLocationOption,
  type AuthUser,
} from '../features/auth/services/authService'
import {
  defaultAuthCapabilities,
  normalizeAuthCapabilities,
  type AuthCapabilities,
} from '../features/auth/types/authCapabilities'
import { routePaths } from '../routes/route-paths'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { syncProfileSuccess } from '../store/slices/authSlice'
import { cn } from '../utils/cn'

type FormState = {
  first_name: string
  last_name: string
  blader_name: string
  gender: '' | 'male' | 'female' | 'do_not_specify'
  birthday: string
  region_id: string
  province_id: string
  city_id: string
}

type ProfileSnapshot = {
  form: FormState
  email: string
  roles: string[]
  capabilities: AuthCapabilities
}

type Tone = 'accent' | 'warning'

const selectClassName =
  'h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus-visible:border-bleyd-accent/55 focus-visible:ring-2 focus-visible:ring-bleyd-accent/35 disabled:cursor-not-allowed disabled:opacity-50'

const initialFormState: FormState = {
  first_name: '',
  last_name: '',
  blader_name: '',
  gender: '',
  birthday: '',
  region_id: '',
  province_id: '',
  city_id: '',
}

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }

  return pathname
}

function isRouteActive(pathname: string, routePath: string) {
  const normalizedPathname = normalizePath(pathname)
  const normalizedRoutePath = normalizePath(routePath)

  return (
    normalizedPathname === normalizedRoutePath ||
    normalizedPathname.startsWith(`${normalizedRoutePath}/`)
  )
}

function toNumberOrUndefined(value: string): number | undefined {
  if (!value) {
    return undefined
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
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

export function ProfileSettingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const isProfileRouteActive = isRouteActive(location.pathname, routePaths.profile)
  const dispatch = useAppDispatch()
  const authSession = useAppSelector((state) => state.auth)
  const [form, setForm] = useState<FormState>(initialFormState)
  const [email, setEmail] = useState('')
  const [roles, setRoles] = useState<string[]>([])
  const [capabilities, setCapabilities] = useState<AuthCapabilities>(defaultAuthCapabilities)
  const [isEditing, setIsEditing] = useState(false)
  const [snapshot, setSnapshot] = useState<ProfileSnapshot | null>(null)
  const [regionOptions, setRegionOptions] = useState<AuthLocationOption[]>([])
  const [provinceOptions, setProvinceOptions] = useState<AuthLocationOption[]>([])
  const [cityOptions, setCityOptions] = useState<AuthLocationOption[]>([])
  const [isLoadingInitial, setIsLoadingInitial] = useState(true)
  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false)
  const [isLoadingCities, setIsLoadingCities] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isRequestingParent, setIsRequestingParent] = useState(false)
  const [isCancellingParentRequest, setIsCancellingParentRequest] = useState(false)
  const [isParentRequestModalOpen, setIsParentRequestModalOpen] = useState(false)
  const [parentIdFrontImage, setParentIdFrontImage] = useState<File | null>(null)
  const [parentIdBackImage, setParentIdBackImage] = useState<File | null>(null)
  const [parentRequestFieldErrors, setParentRequestFieldErrors] = useState<Record<string, string[]>>({})
  const [feedback, setFeedback] = useState<{ tone: Tone; message: string } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  function applyProfileUser(user: AuthUser) {
    const address = user.address
    const nextForm: FormState = {
      first_name: user.first_name ?? '',
      last_name: user.last_name ?? '',
      blader_name: user.blader_name ?? '',
      gender: user.gender ?? '',
      birthday: user.birthday ?? '',
      region_id: address?.region_id ? String(address.region_id) : '',
      province_id: address?.province_id ? String(address.province_id) : '',
      city_id: address?.city_id ? String(address.city_id) : '',
    }
    const nextEmail = user.email ?? ''
    const nextRoles = Array.isArray(user.roles) ? user.roles : []
    const nextCapabilities = normalizeAuthCapabilities(user.capabilities)

    setForm(nextForm)
    setEmail(nextEmail)
    setRoles(nextRoles)
    setCapabilities(nextCapabilities)
    setSnapshot({
      form: nextForm,
      email: nextEmail,
      roles: nextRoles,
      capabilities: nextCapabilities,
    })
  }

  async function syncProfileState() {
    const refreshedProfile = await refreshAuthProfile()
    dispatch(syncProfileSuccess({
      account: refreshedProfile.account,
      activeProfile: refreshedProfile.active_profile,
      profiles: refreshedProfile.profiles,
      user: refreshedProfile.user,
    }))
    applyProfileUser(refreshedProfile.user)
  }

  useEffect(() => {
    if (!isProfileRouteActive) {
      setIsLoadingInitial(false)
      return
    }

    let ignore = false

    void (async () => {
      setIsLoadingInitial(true)
      setFeedback(null)
      setFieldErrors({})

      try {
        const [profileResult, regions] = await Promise.all([fetchAuthProfile(), fetchRegions()])

        if (ignore) {
          return
        }

        setRegionOptions(regions)
        applyProfileUser(profileResult.user)
        dispatch(syncProfileSuccess({
          account: profileResult.account,
          activeProfile: profileResult.active_profile,
          profiles: profileResult.profiles,
          user: profileResult.user,
        }))
        setIsEditing(false)
      } catch (error) {
        if (ignore) {
          return
        }

        setFeedback({
          tone: 'warning',
          message: error instanceof Error ? error.message : 'Unable to load profile.',
        })
      } finally {
        if (!ignore) {
          setIsLoadingInitial(false)
        }
      }
    })()

    return () => {
      ignore = true
    }
  }, [authSession.userId, dispatch, isProfileRouteActive])

  useEffect(() => {
    const regionId = toNumberOrUndefined(form.region_id)

    if (!regionId) {
      setProvinceOptions([])
      setCityOptions([])
      setForm((prev) => ({
        ...prev,
        province_id: '',
        city_id: '',
      }))
      return
    }

    let ignore = false
    setIsLoadingProvinces(true)

    void fetchProvinces(regionId)
      .then((options) => {
        if (ignore) {
          return
        }

        setProvinceOptions(options)
        setForm((prev) => {
          if (!prev.province_id) {
            return prev
          }

          const hasSelectedProvince = options.some((option) => String(option.id) === prev.province_id)
          if (hasSelectedProvince) {
            return prev
          }

          return {
            ...prev,
            province_id: '',
            city_id: '',
          }
        })
      })
      .catch(() => {
        if (ignore) {
          return
        }

        setProvinceOptions([])
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingProvinces(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [form.region_id])

  useEffect(() => {
    const provinceId = toNumberOrUndefined(form.province_id)

    if (!provinceId) {
      setCityOptions([])
      setForm((prev) => ({
        ...prev,
        city_id: '',
      }))
      return
    }

    let ignore = false
    setIsLoadingCities(true)

    void fetchCities(provinceId)
      .then((options) => {
        if (ignore) {
          return
        }

        setCityOptions(options)
        setForm((prev) => {
          if (!prev.city_id) {
            return prev
          }

          const hasSelectedCity = options.some((option) => String(option.id) === prev.city_id)
          if (hasSelectedCity) {
            return prev
          }

          return {
            ...prev,
            city_id: '',
          }
        })
      })
      .catch(() => {
        if (ignore) {
          return
        }

        setCityOptions([])
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingCities(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [form.province_id])

  function handleFormChange(field: keyof FormState, value: string) {
    setForm((prev) => {
      const next: FormState = {
        ...prev,
        [field]: value,
      }

      if (field === 'region_id') {
        next.province_id = ''
        next.city_id = ''
      }

      if (field === 'province_id') {
        next.city_id = ''
      }

      return next
    })
  }

  function handleStartEditing() {
    setIsEditing(true)
    setFieldErrors({})
    setFeedback(null)
  }

  function handleCancelEditing() {
    setFieldErrors({})
    setFeedback(null)

    if (snapshot) {
      setForm(snapshot.form)
      setEmail(snapshot.email)
      setRoles(snapshot.roles)
      setCapabilities(snapshot.capabilities)
    }

    setIsEditing(false)
  }

  const roleLabel = useMemo(() => {
    if (!roles.length) {
      return 'Player'
    }

    return roles.map((role) => role.replace(/_/g, ' ')).join(', ')
  }, [roles])

  const canRequestParent = capabilities.can_request_parent
  const hasPendingParentRequest = capabilities.has_pending_parent_request
  const pendingParentRequestId = capabilities.pending_parent_request_id
  const canOpenParentDashboard = capabilities.can_view_children
  const isChildProfileActive = authSession.activeProfileKind === 'child'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || !isEditing) {
      return
    }

    const trimmedFirstName = form.first_name.trim()
    const trimmedLastName = form.last_name.trim()
    const hasAnyLocation = Boolean(form.region_id || form.province_id || form.city_id)
    const hasCompleteLocation = Boolean(form.region_id && form.province_id && form.city_id)

    if (hasAnyLocation && !hasCompleteLocation) {
      setFieldErrors({
        region_id: ['Complete region, province, and city together.'],
        province_id: ['Complete region, province, and city together.'],
        city_id: ['Complete region, province, and city together.'],
      })
      setFeedback({
        tone: 'warning',
        message: 'Location fields must be completed together.',
      })
      return
    }

    setIsSaving(true)
    setFeedback(null)
    setFieldErrors({})

    try {
      const response = await updateAuthProfile({
        first_name: trimmedFirstName,
        last_name: trimmedLastName,
        gender: form.gender || undefined,
        birthday: form.birthday || undefined,
        region_id: hasCompleteLocation ? Number(form.region_id) : undefined,
        province_id: hasCompleteLocation ? Number(form.province_id) : undefined,
        city_id: hasCompleteLocation ? Number(form.city_id) : undefined,
      })

      dispatch(syncProfileSuccess({
        account: response.account,
        activeProfile: response.active_profile,
        profiles: response.profiles,
        user: response.user,
      }))
      applyProfileUser(response.user)
      setIsEditing(false)
      setFeedback({
        tone: 'accent',
        message: response.message || 'Profile updated successfully.',
      })
    } catch (error) {
      if (error instanceof AuthApiError) {
        setFieldErrors(error.fieldErrors)
        setFeedback({
          tone: 'warning',
          message: error.message,
        })
      } else {
        setFeedback({
          tone: 'warning',
          message: error instanceof Error ? error.message : 'Unable to update your profile.',
        })
      }
    } finally {
      setIsSaving(false)
    }
  }

  async function handleRequestParentAccess() {
    if (!canRequestParent || isRequestingParent) {
      return
    }

    if (!(parentIdFrontImage instanceof File)) {
      setParentRequestFieldErrors({
        ...(parentIdFrontImage ? {} : { id_front_image: ['Front ID image is required.'] }),
      })
      setFeedback({
        tone: 'warning',
        message: 'Select the front ID image before submitting.',
      })
      return
    }

    setIsRequestingParent(true)
    setFeedback(null)
    setParentRequestFieldErrors({})

    try {
      await createParentRequest(parentIdFrontImage, parentIdBackImage)
      await syncProfileState()
      setParentIdFrontImage(null)
      setParentIdBackImage(null)
      setIsParentRequestModalOpen(false)
      setFeedback({
        tone: 'accent',
        message: 'Parent request submitted for review.',
      })
    } catch (error) {
      if (error instanceof AuthApiError) {
        setParentRequestFieldErrors(error.fieldErrors)
      }

      setFeedback({
        tone: 'warning',
        message: error instanceof Error ? error.message : 'Unable to submit parent request.',
      })
    } finally {
      setIsRequestingParent(false)
    }
  }

  async function handleCancelParentAccessRequest() {
    if (!pendingParentRequestId || isCancellingParentRequest) {
      return
    }

    if (!window.confirm('Cancel your pending parent request?')) {
      return
    }

    setIsCancellingParentRequest(true)
    setFeedback(null)

    try {
      await cancelParentRequest(pendingParentRequestId)
      await syncProfileState()
      setFeedback({
        tone: 'accent',
        message: 'Parent request cancelled.',
      })
    } catch (error) {
      setFeedback({
        tone: 'warning',
        message: error instanceof Error ? error.message : 'Unable to cancel parent request.',
      })
    } finally {
      setIsCancellingParentRequest(false)
    }
  }

  return (
    <MainLayout>
      <div className="mx-auto min-h-screen w-full max-w-[1200px] px-2 py-3 sm:px-3 sm:py-4">
        <SiteNavbar />

        <section className="mt-3 space-y-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-white/8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-sm sm:text-base">Profile Settings</CardTitle>
                      <p className="text-xs text-white/55">
                        {isChildProfileActive
                          ? 'View and edit the active child profile managed under your parent account.'
                          : 'View and edit your active player profile and location.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="accent">{roleLabel}</Badge>
                      <Badge tone="muted">{isChildProfileActive ? 'Child Profile' : 'Account Profile'}</Badge>
                    </div>
                  </div>
                </CardHeader>
            <CardContent className="pt-3">
              {isLoadingInitial ? (
                <CardInset aria-live="polite" className="flex items-center gap-2 border-white/10 text-sm text-white/75">
                  <Loader2 className="size-4 animate-spin text-bleyd-accent" aria-hidden="true" />
                  Loading profile…
                </CardInset>
              ) : (
                <form onSubmit={handleSubmit} className="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]">
                  <CardInset className="flex flex-col items-center justify-center gap-3 border-white/10">
                    <img
                      src={logoOnly}
                      alt="Bleyd"
                      className="size-24 object-contain"
                    />
                    <p className="text-center text-[11px] text-white/45">
                      {`${form.first_name} ${form.last_name}`.trim() || form.blader_name || 'Blader'}
                    </p>
                  </CardInset>

                  <CardInset className="space-y-3 border-white/10">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          First name
                        </label>
                        <Input
                          name="first_name"
                          autoComplete="given-name"
                          value={form.first_name}
                          onChange={(event) => handleFormChange('first_name', event.target.value)}
                          readOnly={!isEditing}
                          placeholder="First name"
                          className={cn(
                            'text-white placeholder:text-white/35',
                            !isEditing &&
                              'border-white/10 bg-black/35 text-white/95 focus-visible:border-white/10 focus-visible:ring-0',
                          )}
                        />
                        <FieldErrorText message={firstError(fieldErrors, 'first_name')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Last name
                        </label>
                        <Input
                          name="last_name"
                          autoComplete="family-name"
                          value={form.last_name}
                          onChange={(event) => handleFormChange('last_name', event.target.value)}
                          readOnly={!isEditing}
                          placeholder="Last name"
                          className={cn(
                            'text-white placeholder:text-white/35',
                            !isEditing &&
                              'border-white/10 bg-black/35 text-white/95 focus-visible:border-white/10 focus-visible:ring-0',
                          )}
                        />
                        <FieldErrorText message={firstError(fieldErrors, 'last_name')} />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Blader Name
                        </label>
                        <div className="relative">
                          <Input
                            name="blader_name"
                            value={form.blader_name}
                            readOnly
                            className="cursor-default border-white/10 bg-black/35 pr-8 text-white/95 placeholder:text-white/35 focus-visible:border-white/10 focus-visible:ring-0"
                          />
                          <TooltipProvider delayDuration={200}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="absolute right-2.5 top-1/2 -translate-y-1/2">
                                  <Lock className="size-3.5 text-white/35" />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                Blader names are permanent and cannot be changed.
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          {isChildProfileActive ? 'Access' : 'Email'}
                        </label>
                        <Input
                          name="email"
                          autoComplete="email"
                          value={isChildProfileActive ? 'Managed by parent account' : email}
                          readOnly
                          className="border-white/10 bg-black/35 text-white/95 placeholder:text-white/35 focus-visible:border-white/10 focus-visible:ring-0"
                        />
                        {isChildProfileActive ? (
                          <p className="mt-1 text-xs text-white/45">
                            Child profiles do not have their own email address or login.
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                        Gender
                      </label>
                      <select
                        name="gender"
                        autoComplete="off"
                        value={form.gender}
                        onChange={(event) => handleFormChange('gender', event.target.value)}
                        className={cn(
                          selectClassName,
                          !isEditing &&
                            'disabled:cursor-default disabled:opacity-100 disabled:border-white/10 disabled:bg-black/35 disabled:text-white/95',
                        )}
                        disabled={!isEditing}
                      >
                        <option value="">Select gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="do_not_specify">Prefer not to say</option>
                      </select>
                      <FieldErrorText message={firstError(fieldErrors, 'gender')} />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                        Birthday
                      </label>
                      <Input
                        type="date"
                        name="birthday"
                        autoComplete="bday"
                        value={form.birthday}
                        onChange={(event) => handleFormChange('birthday', event.target.value)}
                        readOnly={!isEditing}
                        className={cn(
                          'text-white placeholder:text-white/35',
                          !isEditing &&
                            'border-white/10 bg-black/35 text-white/95 focus-visible:border-white/10 focus-visible:ring-0',
                        )}
                      />
                      <FieldErrorText message={firstError(fieldErrors, 'birthday')} />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Region
                        </label>
                        <select
                          name="region_id"
                          autoComplete="off"
                          value={form.region_id}
                          onChange={(event) => handleFormChange('region_id', event.target.value)}
                          className={cn(
                            selectClassName,
                            !isEditing &&
                              'disabled:cursor-default disabled:opacity-100 disabled:border-white/10 disabled:bg-black/35 disabled:text-white/95',
                          )}
                          disabled={!isEditing}
                        >
                          <option value="">Select region</option>
                          {regionOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                        <FieldErrorText message={firstError(fieldErrors, 'region_id')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Province
                        </label>
                        <select
                          name="province_id"
                          autoComplete="off"
                          value={form.province_id}
                          onChange={(event) => handleFormChange('province_id', event.target.value)}
                          className={cn(
                            selectClassName,
                            !isEditing &&
                              'disabled:cursor-default disabled:opacity-100 disabled:border-white/10 disabled:bg-black/35 disabled:text-white/95',
                          )}
                          disabled={!isEditing || !form.region_id || isLoadingProvinces}
                        >
                          <option value="">
                            {isLoadingProvinces ? 'Loading provinces…' : 'Select province'}
                          </option>
                          {provinceOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                        <FieldErrorText message={firstError(fieldErrors, 'province_id')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          City
                        </label>
                        <select
                          name="city_id"
                          autoComplete="off"
                          value={form.city_id}
                          onChange={(event) => handleFormChange('city_id', event.target.value)}
                          className={cn(
                            selectClassName,
                            !isEditing &&
                              'disabled:cursor-default disabled:opacity-100 disabled:border-white/10 disabled:bg-black/35 disabled:text-white/95',
                          )}
                          disabled={!isEditing || !form.province_id || isLoadingCities}
                        >
                          <option value="">
                            {isLoadingCities ? 'Loading cities…' : 'Select city'}
                          </option>
                          {cityOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.name}
                            </option>
                          ))}
                        </select>
                        <FieldErrorText message={firstError(fieldErrors, 'city_id')} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      {feedback ? (
                        <p
                          aria-live="polite"
                          className={cn(
                            'text-xs',
                            feedback.tone === 'accent' ? 'text-bleyd-accent' : 'text-[#f2b36f]',
                          )}
                        >
                          {feedback.message}
                        </p>
                      ) : (
                        <p className="text-xs text-white/55">Keep your profile details up to date.</p>
                      )}
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <Button type="button" variant="muted" size="md" onClick={handleCancelEditing}>
                            Cancel
                          </Button>
                          <Button type="submit" size="md" className="min-w-36" disabled={isSaving}>
                            {isSaving ? (
                              <>
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                Saving…
                              </>
                            ) : (
                              'Save changes'
                            )}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {canOpenParentDashboard ? (
                            <Button
                              type="button"
                              variant="muted"
                              size="md"
                              className="min-w-36"
                              onClick={() => navigate(routePaths.parentDashboard)}
                            >
                              Parent Dashboard
                            </Button>
                          ) : hasPendingParentRequest ? (
                            <Button
                              type="button"
                              variant="muted"
                              size="md"
                              className="min-w-36 border-[#f2b36f]/35 text-[#f2b36f] hover:bg-[#f2b36f]/10"
                              onClick={handleCancelParentAccessRequest}
                              disabled={isCancellingParentRequest}
                            >
                              {isCancellingParentRequest ? 'Cancelling…' : 'Cancel Parent Request'}
                            </Button>
                          ) : canRequestParent ? (
                            <>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="inline-flex h-9 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/50 bg-bleyd-accent/10 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent transition hover:border-bleyd-accent/75 hover:bg-bleyd-accent/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                                  >
                                    Request parent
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
                                      setIsParentRequestModalOpen(true)
                                    }}
                                  >
                                    Submit parent request
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>

                              <Dialog
                                open={isParentRequestModalOpen}
                                onOpenChange={(open) => {
                                  setIsParentRequestModalOpen(open)
                                  if (!open) {
                                    setParentIdFrontImage(null)
                                    setParentIdBackImage(null)
                                    setParentRequestFieldErrors({})
                                  }
                                }}
                              >
                                <DialogContent
                                  className="border-white/12 bg-[#0e1117] text-white sm:max-w-md"
                                  aria-describedby={undefined}
                                >
                                  <DialogHeader>
                                    <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                                      Parent Request
                                    </DialogTitle>
                                  </DialogHeader>
                                  <form
                                    className="space-y-3"
                                    onSubmit={(event) => {
                                      event.preventDefault()
                                      void handleRequestParentAccess()
                                    }}
                                  >
                                    <div>
                                      <label
                                        htmlFor="parent-id-front-image"
                                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/62"
                                      >
                                        ID Front (Required)
                                      </label>
                                      <Input
                                        id="parent-id-front-image"
                                        name="id_front_image"
                                        type="file"
                                        accept="image/*"
                                        className="h-9 border-white/14 bg-black/35 text-xs text-white file:mr-2 file:rounded-sm file:border-0 file:bg-bleyd-accent/20 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                                        onChange={(event) => {
                                          setParentIdFrontImage(event.target.files?.[0] ?? null)
                                          setParentRequestFieldErrors((current) => {
                                            if (!current.id_front_image) {
                                              return current
                                            }

                                            const next = { ...current }
                                            delete next.id_front_image
                                            return next
                                          })
                                        }}
                                      />
                                      <FieldErrorText message={firstError(parentRequestFieldErrors, 'id_front_image')} />
                                    </div>
                                    <div>
                                      <label
                                        htmlFor="parent-id-back-image"
                                        className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-white/62"
                                      >
                                        ID Back (Optional)
                                      </label>
                                      <Input
                                        id="parent-id-back-image"
                                        name="id_back_image"
                                        type="file"
                                        accept="image/*"
                                        className="h-9 border-white/14 bg-black/35 text-xs text-white file:mr-2 file:rounded-sm file:border-0 file:bg-bleyd-accent/20 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:uppercase file:tracking-[0.12em] file:text-bleyd-accent"
                                        onChange={(event) => {
                                          setParentIdBackImage(event.target.files?.[0] ?? null)
                                          setParentRequestFieldErrors((current) => {
                                            if (!current.id_back_image) {
                                              return current
                                            }

                                            const next = { ...current }
                                            delete next.id_back_image
                                            return next
                                          })
                                        }}
                                      />
                                      <FieldErrorText message={firstError(parentRequestFieldErrors, 'id_back_image')} />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                      <Button
                                        type="button"
                                        variant="muted"
                                        size="sm"
                                        onClick={() => setIsParentRequestModalOpen(false)}
                                        disabled={isRequestingParent}
                                      >
                                        Cancel
                                      </Button>
                                      <Button
                                        type="submit"
                                        variant="outline"
                                        size="sm"
                                        disabled={isRequestingParent}
                                      >
                                        {isRequestingParent ? 'Submitting…' : 'Submit request'}
                                      </Button>
                                    </div>
                                  </form>
                                </DialogContent>
                              </Dialog>
                            </>
                          ) : null}
                          <Button type="button" size="md" className="min-w-36" onClick={handleStartEditing}>
                            Edit profile
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardInset>
                </form>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </MainLayout>
  )
}

export default ProfileSettingsPage
