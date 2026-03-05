import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { Camera, Loader2, Trash2 } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Avatar } from '../components/ui/avatar'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import {
  AuthApiError,
  fetchAuthProfile,
  fetchCities,
  fetchProvinces,
  fetchRegions,
  updateAuthProfile,
  type AuthLocationOption,
} from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { useAppDispatch } from '../store/hooks'
import { syncProfileSuccess } from '../store/slices/authSlice'
import { cn } from '../utils/cn'

type FormState = {
  first_name: string
  last_name: string
  username: string
  gender: '' | 'male' | 'female' | 'do_not_specify'
  region_id: string
  province_id: string
  city_id: string
}

type ProfileSnapshot = {
  form: FormState
  email: string
  roles: string[]
  profileImagePreview: string | null
}

type Tone = 'accent' | 'warning'

const selectClassName =
  'h-10 w-full rounded-md border border-white/10 bg-black/30 px-3 text-sm text-white outline-none transition focus-visible:border-bleyd-accent/55 focus-visible:ring-2 focus-visible:ring-bleyd-accent/35 disabled:cursor-not-allowed disabled:opacity-50'

const initialFormState: FormState = {
  first_name: '',
  last_name: '',
  username: '',
  gender: '',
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

  return <p className="mt-1 text-xs text-[#f2b36f]">{message}</p>
}

export function ProfileSettingsPage() {
  const location = useLocation()
  const isProfileRouteActive = isRouteActive(location.pathname, routePaths.profile)
  const dispatch = useAppDispatch()
  const [form, setForm] = useState<FormState>(initialFormState)
  const [email, setEmail] = useState('')
  const [roles, setRoles] = useState<string[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null)
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null)
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null)
  const [removeProfileImage, setRemoveProfileImage] = useState(false)
  const [snapshot, setSnapshot] = useState<ProfileSnapshot | null>(null)
  const [regionOptions, setRegionOptions] = useState<AuthLocationOption[]>([])
  const [provinceOptions, setProvinceOptions] = useState<AuthLocationOption[]>([])
  const [cityOptions, setCityOptions] = useState<AuthLocationOption[]>([])
  const [isLoadingInitial, setIsLoadingInitial] = useState(true)
  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false)
  const [isLoadingCities, setIsLoadingCities] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ tone: Tone; message: string } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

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

        const user = profileResult.user
        const address = user.address
        const nextForm: FormState = {
          first_name: user.first_name ?? '',
          last_name: user.last_name ?? '',
          username: user.username ?? '',
          gender: user.gender ?? '',
          region_id: address?.region_id ? String(address.region_id) : '',
          province_id: address?.province_id ? String(address.province_id) : '',
          city_id: address?.city_id ? String(address.city_id) : '',
        }
        const nextEmail = user.email ?? ''
        const nextRoles = Array.isArray(user.roles) ? user.roles : []
        const nextProfileImagePreview = user.profile_image_url ?? null

        setRegionOptions(regions)
        setForm(nextForm)
        setEmail(nextEmail)
        setRoles(nextRoles)
        setProfileImagePreview(nextProfileImagePreview)
        setProfileImageFile(null)
        setRemoveProfileImage(false)
        setIsEditing(false)
        setSnapshot({
          form: nextForm,
          email: nextEmail,
          roles: nextRoles,
          profileImagePreview: nextProfileImagePreview,
        })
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
  }, [isProfileRouteActive])

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl)
      }
    }
  }, [previewObjectUrl])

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

  function handleProfileImageChange(event: ChangeEvent<HTMLInputElement>) {
    if (!isEditing) {
      return
    }

    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl)
    }

    const objectUrl = URL.createObjectURL(file)
    setPreviewObjectUrl(objectUrl)
    setProfileImagePreview(objectUrl)
    setProfileImageFile(file)
    setRemoveProfileImage(false)
  }

  function handleRemoveProfileImage() {
    if (!isEditing) {
      return
    }

    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl)
    }

    setPreviewObjectUrl(null)
    setProfileImagePreview(null)
    setProfileImageFile(null)
    setRemoveProfileImage(true)
  }

  function handleStartEditing() {
    setIsEditing(true)
    setFieldErrors({})
    setFeedback(null)
  }

  function handleCancelEditing() {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl)
    }

    setPreviewObjectUrl(null)
    setProfileImageFile(null)
    setRemoveProfileImage(false)
    setFieldErrors({})
    setFeedback(null)

    if (snapshot) {
      setForm(snapshot.form)
      setEmail(snapshot.email)
      setRoles(snapshot.roles)
      setProfileImagePreview(snapshot.profileImagePreview)
    }

    setIsEditing(false)
  }

  const roleLabel = useMemo(() => {
    if (!roles.length) {
      return 'Player'
    }

    return roles.map((role) => role.replace(/_/g, ' ')).join(', ')
  }, [roles])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || !isEditing) {
      return
    }

    const trimmedFirstName = form.first_name.trim()
    const trimmedLastName = form.last_name.trim()
    const trimmedUsername = form.username.trim()
    const hasAnyLocation = Boolean(form.region_id || form.province_id || form.city_id)
    const hasCompleteLocation = Boolean(form.region_id && form.province_id && form.city_id)

    if (!trimmedFirstName || !trimmedLastName || !trimmedUsername || !form.gender) {
      const nextErrors: Record<string, string[]> = {}
      if (!trimmedFirstName) nextErrors.first_name = ['First name is required.']
      if (!trimmedLastName) nextErrors.last_name = ['Last name is required.']
      if (!trimmedUsername) nextErrors.username = ['Username is required.']
      if (!form.gender) nextErrors.gender = ['Gender is required.']
      setFieldErrors(nextErrors)
      setFeedback({
        tone: 'warning',
        message: 'Please complete all required fields.',
      })
      return
    }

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
        username: trimmedUsername,
        gender: form.gender,
        region_id: hasCompleteLocation ? Number(form.region_id) : undefined,
        province_id: hasCompleteLocation ? Number(form.province_id) : undefined,
        city_id: hasCompleteLocation ? Number(form.city_id) : undefined,
        profile_image: profileImageFile,
        remove_profile_image: removeProfileImage ? true : undefined,
      })

      dispatch(syncProfileSuccess({ user: response.user }))

      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl)
      }

      setPreviewObjectUrl(null)
      setProfileImageFile(null)
      setRemoveProfileImage(false)
      setProfileImagePreview(response.user.profile_image_url ?? null)
      setRoles(Array.isArray(response.user.roles) ? response.user.roles : [])
      const nextEmail = response.user.email ?? email
      const nextForm: FormState = {
        first_name: response.user.first_name ?? trimmedFirstName,
        last_name: response.user.last_name ?? trimmedLastName,
        username: response.user.username ?? trimmedUsername,
        gender: response.user.gender ?? form.gender,
        region_id: response.user.address?.region_id ? String(response.user.address.region_id) : '',
        province_id: response.user.address?.province_id ? String(response.user.address.province_id) : '',
        city_id: response.user.address?.city_id ? String(response.user.address.city_id) : '',
      }
      const nextRoles = Array.isArray(response.user.roles) ? response.user.roles : []
      const nextProfileImagePreview = response.user.profile_image_url ?? null

      setEmail(nextEmail)
      setForm(nextForm)
      setSnapshot({
        form: nextForm,
        email: nextEmail,
        roles: nextRoles,
        profileImagePreview: nextProfileImagePreview,
      })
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
                    View and edit your account profile and location.
                  </p>
                </div>
                <Badge tone="accent">{roleLabel}</Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {isLoadingInitial ? (
                <CardInset className="flex items-center gap-2 border-white/10 text-sm text-white/75">
                  <Loader2 className="size-4 animate-spin text-bleyd-accent" aria-hidden="true" />
                  Loading profile...
                </CardInset>
              ) : (
                <form onSubmit={handleSubmit} className="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)]">
                  <CardInset className="space-y-3 border-white/10">
                    <div className="flex justify-center">
                      <Avatar
                        name={`${form.first_name} ${form.last_name}`.trim() || form.username || 'User'}
                        imageUrl={profileImagePreview}
                        size="lg"
                        className="size-24"
                      />
                    </div>
                    <label className="block">
                      <span className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                        Profile Image
                      </span>
                      <span
                        className={cn(
                          'inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 text-xs font-semibold uppercase tracking-[0.1em] text-white/85 transition',
                          isEditing
                            ? 'cursor-pointer hover:border-bleyd-accent/55 hover:bg-bleyd-accent/10'
                            : 'cursor-default opacity-75',
                        )}
                      >
                        <Camera className="size-4" aria-hidden="true" />
                        Upload Image
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfileImageChange}
                        disabled={!isEditing}
                        className="sr-only"
                      />
                    </label>
                    <Button
                      type="button"
                      variant="muted"
                      size="sm"
                      className="w-full"
                      onClick={handleRemoveProfileImage}
                      disabled={!isEditing || (!profileImagePreview && !profileImageFile)}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Remove image
                    </Button>
                    <p className="text-[11px] text-white/55">
                      Max upload size: 5MB. JPG, PNG, and WebP are accepted.
                    </p>
                  </CardInset>

                  <CardInset className="space-y-3 border-white/10">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          First name
                        </label>
                        <Input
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
                          Username
                        </label>
                        <Input
                          value={form.username}
                          onChange={(event) => handleFormChange('username', event.target.value)}
                          readOnly={!isEditing}
                          placeholder="Username"
                          className={cn(
                            'text-white placeholder:text-white/35',
                            !isEditing &&
                              'border-white/10 bg-black/35 text-white/95 focus-visible:border-white/10 focus-visible:ring-0',
                          )}
                        />
                        <FieldErrorText message={firstError(fieldErrors, 'username')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Email
                        </label>
                        <Input
                          value={email}
                          readOnly
                          className="border-white/10 bg-black/35 text-white/95 placeholder:text-white/35 focus-visible:border-white/10 focus-visible:ring-0"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                        Gender
                      </label>
                      <select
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

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1.5 block text-xs uppercase tracking-[0.12em] text-white/65">
                          Region
                        </label>
                        <select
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
                            {isLoadingProvinces ? 'Loading provinces...' : 'Select province'}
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
                            {isLoadingCities ? 'Loading cities...' : 'Select city'}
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
                                Saving...
                              </>
                            ) : (
                              'Save changes'
                            )}
                          </Button>
                        </div>
                      ) : (
                        <Button type="button" size="md" className="min-w-36" onClick={handleStartEditing}>
                          Edit profile
                        </Button>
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
