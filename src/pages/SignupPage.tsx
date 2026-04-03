import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import {
  ArrowLeft,
  CheckCircle2,
  Chrome,
  Facebook,
  Loader2,
  ShieldCheck,
} from 'lucide-react'

import bleydTextDarkMode from '../assets/branding/bleyd-text-dark-mode.png'
import logoDarkMode from '../assets/branding/logo-dark-mode.png'
import { MainLayout } from '../components/layouts/MainLayout'
import { toast } from '../components/ui/toast'
import {
  AuthApiError,
  getCitiesQueryOptions,
  getProvincesQueryOptions,
  getRegionsQueryOptions,
  registerUser,
  resendVerificationEmail,
  type AuthLocationOption,
  type RegisterResponse,
} from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

type SignupStep = 'account' | 'identity' | 'location' | 'agreements' | 'success'

type SignupFormState = {
  accountType: 'player' | 'parent'
  bladerName: string
  email: string
  password: string
  passwordConfirmation: string
  firstName: string
  lastName: string
  gender: '' | 'male' | 'female' | 'do_not_specify'
  birthday: string
  regionId: string
  provinceId: string
  cityId: string
}

type ConsentState = {
  terms: boolean
  underage: boolean
}

const SIGNUP_STEPS: Array<{ key: Exclude<SignupStep, 'success'>; label: string }> = [
  { key: 'account', label: 'Account' },
  { key: 'identity', label: 'Profile' },
  { key: 'location', label: 'Location' },
  { key: 'agreements', label: 'Review' },
]

const initialFormState: SignupFormState = {
  accountType: 'player',
  bladerName: '',
  email: '',
  password: '',
  passwordConfirmation: '',
  firstName: '',
  lastName: '',
  gender: '',
  birthday: '',
  regionId: '',
  provinceId: '',
  cityId: '',
}

const SIGNUP_DRAFT_STORAGE_KEY = 'bleyd.signup-draft.v1'
const SIGNUP_DRAFT_TTL_MS = 60 * 60 * 1000 // 1 hour

type SignupDraft = {
  version: 1
  savedAt: string
  expiresAt: string
  step: Exclude<SignupStep, 'success'>
  form: Pick<
    SignupFormState,
    | 'accountType'
    | 'bladerName'
    | 'email'
    | 'firstName'
    | 'lastName'
    | 'gender'
    | 'birthday'
    | 'regionId'
    | 'provinceId'
    | 'cityId'
  >
  consents: ConsentState
}

function readSignupDraft(): SignupDraft | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.localStorage.getItem(SIGNUP_DRAFT_STORAGE_KEY)
    if (!raw) {
      return null
    }

    const parsed = JSON.parse(raw) as Partial<SignupDraft> | null
    if (!parsed || parsed.version !== 1) {
      return null
    }

    const expiresAt =
      typeof parsed.expiresAt === 'string'
        ? new Date(parsed.expiresAt)
        : null

    if (!expiresAt || Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
      clearSignupDraft()
      return null
    }

    const step = parsed.step
    if (!step || !SIGNUP_STEPS.some((item) => item.key === step)) {
      return null
    }

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      expiresAt: expiresAt.toISOString(),
      step,
      form: {
        accountType:
          parsed.form?.accountType === 'parent'
            ? 'parent'
            : 'player',
        bladerName: String(parsed.form?.bladerName ?? ''),
        email: String(parsed.form?.email ?? ''),
        firstName: String(parsed.form?.firstName ?? ''),
        lastName: String(parsed.form?.lastName ?? ''),
        gender:
          parsed.form?.gender === 'male' ||
          parsed.form?.gender === 'female' ||
          parsed.form?.gender === 'do_not_specify'
            ? parsed.form.gender
            : '',
        birthday: String(parsed.form?.birthday ?? ''),
        regionId: String(parsed.form?.regionId ?? ''),
        provinceId: String(parsed.form?.provinceId ?? ''),
        cityId: String(parsed.form?.cityId ?? ''),
      },
      consents: {
        terms: Boolean(parsed.consents?.terms),
        underage: Boolean(parsed.consents?.underage),
      },
    }
  } catch {
    return null
  }
}

function writeSignupDraft(
  step: Exclude<SignupStep, 'success'>,
  form: SignupFormState,
  consents: ConsentState,
) {
  if (typeof window === 'undefined') {
    return
  }

  const now = Date.now()
  const draft: SignupDraft = {
    version: 1,
    savedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SIGNUP_DRAFT_TTL_MS).toISOString(),
    step,
    form: {
      accountType: form.accountType,
      bladerName: form.bladerName,
      email: form.email,
      firstName: form.firstName,
      lastName: form.lastName,
      gender: form.gender,
      birthday: form.birthday,
      regionId: form.regionId,
      provinceId: form.provinceId,
      cityId: form.cityId,
    },
    consents,
  }

  try {
    window.localStorage.setItem(SIGNUP_DRAFT_STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

function clearSignupDraft() {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.removeItem(SIGNUP_DRAFT_STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

function hasSignupDraftContent(form: SignupFormState, consents: ConsentState) {
  return Boolean(
    form.bladerName ||
      form.email ||
      form.firstName ||
      form.lastName ||
      form.gender ||
      form.birthday ||
      form.regionId ||
      form.provinceId ||
      form.cityId ||
      consents.terms ||
      consents.underage,
  )
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  return fallback
}


function SocialAuthButton({
  label,
  icon,
  className,
}: {
  label: string
  icon: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      disabled
      title="Social sign-in is not wired yet."
      className={cn(
        'inline-flex h-10 w-full items-center justify-center gap-2 rounded-sm border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white/85 transition disabled:cursor-not-allowed disabled:opacity-85',
        className,
      )}
    >
      <span className="inline-flex size-4 items-center justify-center text-white/90">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  )
}

function FieldErrorText({ message }: { message?: string }) {
  if (!message) {
    return null
  }

  return <p className="text-xs text-amber-200/90">{message}</p>
}

function TextField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  placeholder,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  autoComplete?: string
  placeholder?: string
  error?: string
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        className={cn(
          'h-11 w-full rounded-sm border bg-black/35 px-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/30',
          error
            ? 'border-amber-400/40 focus:border-amber-300/50'
            : 'border-white/10 focus:border-bleyd-accent/50',
        )}
      />
      <FieldErrorText message={error} />
    </div>
  )
}

function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  loading,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: AuthLocationOption[]
  placeholder: string
  disabled?: boolean
  loading?: boolean
  error?: string
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-11 w-full appearance-none rounded-sm border bg-black/35 px-3 pr-9 text-sm text-white focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60',
            error
              ? 'border-amber-400/40 focus:border-amber-300/50'
              : 'border-white/10 focus:border-bleyd-accent/50 focus:ring-bleyd-accent/30',
          )}
        >
          <option value="" className="bg-neutral-900 text-white/70">
            {loading ? `Loading ${label.toLowerCase()}…` : placeholder}
          </option>
          {options.map((option) => (
            <option
              key={option.id}
              value={String(option.id)}
              className="bg-neutral-900 text-white"
            >
              {option.name}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/40">
          ▼
        </span>
      </div>
      <FieldErrorText message={error} />
    </div>
  )
}

function ConsentRow({
  id,
  checked,
  onChange,
  children,
}: {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label htmlFor={id} className="flex items-start gap-2 text-sm text-white/70">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 rounded-sm border-white/20 bg-black/35 text-bleyd-accent focus:ring-2 focus:ring-bleyd-accent/40"
      />
      <span className="leading-5">{children}</span>
    </label>
  )
}

function SignUpBrandPanel() {
  return (
    <section className="relative hidden h-full min-h-0 overflow-hidden bg-[#262626]/70 p-6 text-white xl:flex xl:flex-col xl:border-r xl:border-white/10">
      <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(255,255,255,0.15)_1px,transparent_1px)] [background-size:6px_6px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(100,198,194,0.12),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(100,198,194,0.08),transparent_45%)]" />
      <div className="relative flex items-center justify-between">
        <img
          src={bleydTextDarkMode}
          alt="Bleyd"
          width={220}
          height={48}
          className="h-10 w-auto object-contain"
        />
        <Link
          to={routePaths.home}
          className="inline-flex items-center gap-1 rounded-sm border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-white/80 transition hover:bg-black/35"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Home
        </Link>
      </div>

      <div className="relative mt-10 space-y-5">
        <div className="inline-flex items-center gap-2 rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-3 py-2">
          <ShieldCheck className="size-4 text-bleyd-accent" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
            Player Registration
          </span>
        </div>

        <div className="max-w-md space-y-3">
          <h1 className="font-display text-3xl uppercase tracking-[0.08em] text-white xl:text-4xl">
            Sign Up For Bleyd
          </h1>
          <p className="text-base leading-7 text-white/70">
            Multi-step signup keeps the form focused while collecting the fields
            required by the current API.
          </p>
        </div>

        <div className="grid gap-3 text-sm text-white/75">
          <div className="rounded-sm border border-white/10 bg-black/20 px-4 py-3">
            Step-by-step account, profile, and location details
          </div>
          <div className="rounded-sm border border-white/10 bg-black/20 px-4 py-3">
            Email verification after registration before login
          </div>
          <div className="rounded-sm border border-white/10 bg-black/20 px-4 py-3">
            Welcome and resend verification flow built-in
          </div>
                        </div>
      </div>

      <div className="relative mt-auto flex items-end justify-center pt-10">
        <img
          src={logoDarkMode}
          alt=""
          aria-hidden="true"
          width={420}
          height={240}
          className="h-auto w-[70%] max-w-[24rem] object-contain opacity-85"
        />
      </div>
    </section>
  )
}

function AuthModeSwitch() {
  return (
    <div className="mb-3 rounded-sm border border-white/10 bg-black/30 p-1">
      <div className="grid grid-cols-2 gap-1">
        <Link
          to={routePaths.login}
          className="inline-flex h-10 items-center justify-center rounded-sm border border-transparent bg-transparent text-sm font-semibold text-white/75 transition hover:border-white/10 hover:bg-white/5"
        >
          Login
        </Link>
        <div className="inline-flex h-10 items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/20 text-sm font-semibold text-bleyd-accent">
          Sign Up
        </div>
                        </div>
    </div>
  )
}

function SignupStepProgress({
  activeStep,
}: {
  activeStep: Exclude<SignupStep, 'success'>
}) {
  const activeIndex = SIGNUP_STEPS.findIndex((step) => step.key === activeStep)

  return (
    <div className="mb-3 space-y-1.5">
      <div className="flex flex-col gap-1 text-[11px] uppercase tracking-[0.12em] text-white/55 sm:flex-row sm:items-center sm:justify-between">
        <span>Signup Progress</span>
        <span>
          Step {activeIndex + 1} / {SIGNUP_STEPS.length}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SIGNUP_STEPS.map((step, index) => {
          const isActive = step.key === activeStep
          const isComplete = index < activeIndex
          return (
            <div
              key={step.key}
              className={cn(
                'rounded-sm border px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.08em]',
                isActive && 'border-bleyd-accent/40 bg-bleyd-accent/15 text-bleyd-accent',
                isComplete &&
                  'border-bleyd-accent/20 bg-bleyd-accent/8 text-white/85',
                !isActive && !isComplete && 'border-white/10 bg-black/20 text-white/45',
              )}
            >
              {step.label}
            </div>
          )
        })}
      </div>
                        </div>
  )
}

function mapApiFieldToUiKey(field: string): keyof SignupFormState | 'consents' | null {
  const map: Record<string, keyof SignupFormState> = {
    blader_name: 'bladerName',
    email: 'email',
    password: 'password',
    password_confirmation: 'passwordConfirmation',
    first_name: 'firstName',
    last_name: 'lastName',
    gender: 'gender',
    birthday: 'birthday',
    region_id: 'regionId',
    province_id: 'provinceId',
    city_id: 'cityId',
  }

  return map[field] ?? null
}

function stepForField(field: string): Exclude<SignupStep, 'success'> {
  const uiKey = mapApiFieldToUiKey(field)

  if (
    uiKey === 'bladerName' ||
    uiKey === 'email' ||
    uiKey === 'password' ||
    uiKey === 'passwordConfirmation'
  ) {
    return 'account'
  }

  if (uiKey === 'firstName' || uiKey === 'lastName' || uiKey === 'gender' || uiKey === 'birthday') {
    return 'identity'
  }

  if (uiKey === 'regionId' || uiKey === 'provinceId' || uiKey === 'cityId') {
    return 'location'
  }

  return 'agreements'
}

export function SignupPage() {
  const [initialDraft] = useState<SignupDraft | null>(() => readSignupDraft())
  const [currentStep, setCurrentStep] = useState<SignupStep>(initialDraft?.step ?? 'account')
  const [form, setForm] = useState<SignupFormState>(() => ({
    ...initialFormState,
    ...(initialDraft?.form ?? {}),
  }))
  const [consents, setConsents] = useState<ConsentState>(
    initialDraft?.consents ?? {
      terms: false,
      underage: false,
    },
  )
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitErrorMessage, setSubmitErrorMessage] = useState<string | null>(null)
  const [registered, setRegistered] = useState<RegisterResponse | null>(null)
  const [resendMessage, setResendMessage] = useState<string | null>(null)
  const [resendTone, setResendTone] = useState<'success' | 'warning'>('success')
  const submitToastKeyRef = useRef<string | null>(null)
  const resendToastKeyRef = useRef<string | null>(null)
  const registrationToastKeyRef = useRef<string | null>(null)
  const regionsToastKeyRef = useRef<string | null>(null)
  const provincesToastKeyRef = useRef<string | null>(null)
  const citiesToastKeyRef = useRef<string | null>(null)
  const regionId = Number(form.regionId)
  const hasValidRegionId = Number.isFinite(regionId) && regionId > 0
  const provinceId = Number(form.provinceId)
  const hasValidProvinceId = Number.isFinite(provinceId) && provinceId > 0

  const regionsQuery = useQuery(getRegionsQueryOptions())

  const provincesQuery = useQuery({
    ...getProvincesQueryOptions(hasValidRegionId ? regionId : 0),
    enabled: hasValidRegionId,
  })

  const citiesQuery = useQuery({
    ...getCitiesQueryOptions(hasValidProvinceId ? provinceId : 0),
    enabled: hasValidProvinceId,
  })

  const registerMutation = useMutation({
    mutationFn: registerUser,
  })

  const resendVerificationMutation = useMutation({
    mutationFn: resendVerificationEmail,
  })
  const registering = registerMutation.isPending
  const resendingVerification = resendVerificationMutation.isPending

  useEffect(() => {
    if (!submitErrorMessage) {
      submitToastKeyRef.current = null
      return
    }

    if (submitToastKeyRef.current === submitErrorMessage) {
      return
    }

    submitToastKeyRef.current = submitErrorMessage
    toast({
      title: 'Unable to create account',
      description: submitErrorMessage,
      variant: 'destructive',
    })
  }, [submitErrorMessage])

  useEffect(() => {
    if (!resendMessage) {
      resendToastKeyRef.current = null
      return
    }

    const nextResendKey = resendTone + ':' + resendMessage

    if (resendToastKeyRef.current === nextResendKey) {
      return
    }

    resendToastKeyRef.current = nextResendKey
    toast({
      title: resendTone === 'warning' ? 'Verification email not sent' : 'Verification email sent',
      description: resendMessage,
      variant: resendTone === 'warning' ? 'warning' : 'success',
    })
  }, [resendMessage, resendTone])

  useEffect(() => {
    if (!registered) {
      registrationToastKeyRef.current = null
      return
    }

    const nextRegistrationKey = String(registered.user.id) + ':' + (registered.message ?? '')

    if (registrationToastKeyRef.current === nextRegistrationKey) {
      return
    }

    registrationToastKeyRef.current = nextRegistrationKey
    toast({
      title: 'Account created',
      description: registered.message ?? 'Verify your email before logging in.',
      variant: 'success',
    })
  }, [registered])

  useEffect(() => {
    const nextMessage = regionsQuery.isError
      ? getErrorMessage(regionsQuery.error, 'Unable to load locations.')
      : null

    if (!nextMessage) {
      regionsToastKeyRef.current = null
      return
    }

    if (regionsToastKeyRef.current === nextMessage) {
      return
    }

    regionsToastKeyRef.current = nextMessage
    toast({
      title: 'Unable to load locations',
      description: nextMessage,
      variant: 'warning',
    })
  }, [regionsQuery.error, regionsQuery.isError])

  useEffect(() => {
    const nextMessage = provincesQuery.isError
      ? getErrorMessage(provincesQuery.error, 'Unable to load provinces.')
      : null

    if (!nextMessage) {
      provincesToastKeyRef.current = null
      return
    }

    if (provincesToastKeyRef.current === nextMessage) {
      return
    }

    provincesToastKeyRef.current = nextMessage
    toast({
      title: 'Unable to load provinces',
      description: nextMessage,
      variant: 'warning',
    })
  }, [provincesQuery.error, provincesQuery.isError])

  useEffect(() => {
    const nextMessage = citiesQuery.isError
      ? getErrorMessage(citiesQuery.error, 'Unable to load cities.')
      : null

    if (!nextMessage) {
      citiesToastKeyRef.current = null
      return
    }

    if (citiesToastKeyRef.current === nextMessage) {
      return
    }

    citiesToastKeyRef.current = nextMessage
    toast({
      title: 'Unable to load cities',
      description: nextMessage,
      variant: 'warning',
    })
  }, [citiesQuery.error, citiesQuery.isError])

  useEffect(() => {
    if (registered || currentStep === 'success') {
      clearSignupDraft()
      return
    }

    if (!hasSignupDraftContent(form, consents)) {
      clearSignupDraft()
      return
    }

    writeSignupDraft(currentStep, form, consents)
  }, [consents, currentStep, form, registered])

  function setFieldValue<K extends keyof SignupFormState>(key: K, value: SignupFormState[K]) {
    setForm((prev) => {
      if (key === 'regionId') {
        return {
          ...prev,
          regionId: String(value),
          provinceId: '',
          cityId: '',
        }
      }

      if (key === 'provinceId') {
        return {
          ...prev,
          provinceId: String(value),
          cityId: '',
        }
      }

      return {
        ...prev,
        [key]: value,
      }
    })

    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[key]
      if (key === 'regionId') {
        delete next.provinceId
        delete next.cityId
      }
      if (key === 'provinceId') {
        delete next.cityId
      }
      return next
    })

    setSubmitErrorMessage(null)
    setResendMessage(null)
  }

  function validateStep(step: Exclude<SignupStep, 'success'>) {
    const errors: Record<string, string> = {}

    if (step === 'account') {
      if (!form.bladerName.trim()) {
        errors.bladerName = 'Blader Name is required.'
      }
      if (!form.email.trim()) {
        errors.email = 'Email is required.'
      } else if (!/\S+@\S+\.\S+/.test(form.email)) {
        errors.email = 'Enter a valid email address.'
      }
      if (!form.password) {
        errors.password = 'Password is required.'
      } else if (form.password.length < 8) {
        errors.password = 'Password must be at least 8 characters.'
      }
      if (!form.passwordConfirmation) {
        errors.passwordConfirmation = 'Please confirm your password.'
      } else if (form.password !== form.passwordConfirmation) {
        errors.passwordConfirmation = 'Password confirmation does not match.'
      }
    }

    if (step === 'identity') {
      if (!form.firstName.trim()) {
        errors.firstName = 'First name is required.'
      }
      if (!form.lastName.trim()) {
        errors.lastName = 'Last name is required.'
      }
      if (!form.gender) {
        errors.gender = 'Please select a gender option.'
      }
      if (!form.birthday) {
        errors.birthday = 'Birthday is required.'
      }
    }

    if (step === 'location') {
      if (!form.regionId) {
        errors.regionId = 'Region is required.'
      }
      if (!form.provinceId) {
        errors.provinceId = 'Province is required.'
      }
      if (!form.cityId) {
        errors.cityId = 'City is required.'
      }
    }

    if (step === 'agreements') {
      if (!consents.terms) {
        errors.consents = 'You must agree to the Terms and Conditions and Privacy Policy.'
      } else if (!consents.underage) {
        errors.consents = 'Please confirm the Underage Registration Agreement.'
      }
    }

    setFieldErrors((prev) => ({ ...prev, ...errors }))

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    }
  }

  function handleNextStep() {
    if (currentStep === 'success') {
      return
    }

    const { isValid } = validateStep(currentStep)
    if (!isValid) {
      return
    }

    const currentIndex = SIGNUP_STEPS.findIndex((step) => step.key === currentStep)
    const next = SIGNUP_STEPS[currentIndex + 1]
    if (next) {
      setCurrentStep(next.key)
    }
  }

  function handlePreviousStep() {
    if (currentStep === 'success') {
      return
    }

    const currentIndex = SIGNUP_STEPS.findIndex((step) => step.key === currentStep)
    const prev = SIGNUP_STEPS[currentIndex - 1]
    if (prev) {
      setCurrentStep(prev.key)
    }
  }

  async function handleResendVerification() {
    const email = form.email.trim() || registered?.user.email?.trim()

    if (!email) {
      setResendTone('warning')
      setResendMessage('Enter your email first so we know where to send verification.')
      return
    }

    setResendMessage(null)

    try {
      const response = await resendVerificationMutation.mutateAsync(email)
      setResendTone('success')
      setResendMessage(response.message)
    } catch (error: unknown) {
      setResendTone('warning')
      setResendMessage(getErrorMessage(error, 'Unable to resend verification email.'))
    }
  }

  async function handleSubmitRegistration() {
    const validationResults = SIGNUP_STEPS.map((step) => ({
      step: step.key,
      result: validateStep(step.key),
    }))

    const firstInvalid = validationResults.find((entry) => !entry.result.isValid)
    if (firstInvalid) {
      setCurrentStep(firstInvalid.step)
      return
    }

    setSubmitErrorMessage(null)
    setResendMessage(null)

    try {
      const response = await registerMutation.mutateAsync({
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        gender: form.gender as 'male' | 'female' | 'do_not_specify',
        birthday: form.birthday,
        blader_name: form.bladerName.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.passwordConfirmation,
        region_id: Number(form.regionId),
        province_id: Number(form.provinceId),
        city_id: Number(form.cityId),
      })

      setRegistered(response)
      setCurrentStep('success')
      clearSignupDraft()
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setSubmitErrorMessage(error.message)

        const mappedErrors: Record<string, string> = {}
        let firstStepFromApiError: Exclude<SignupStep, 'success'> | null = null

        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          const uiKey = mapApiFieldToUiKey(field)
          if (!uiKey) {
            continue
          }

          mappedErrors[uiKey] = messages[0] ?? 'Invalid value.'

          if (!firstStepFromApiError) {
            firstStepFromApiError = stepForField(field)
          }
        }

        if (Object.keys(mappedErrors).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...mappedErrors }))
        }

        if (firstStepFromApiError) {
          setCurrentStep(firstStepFromApiError)
        }
      } else {
        setSubmitErrorMessage(
          error instanceof Error ? error.message : 'Unable to register right now.',
        )
      }
    }
  }

  const activeStepKey =
    currentStep === 'success' ? 'agreements' : currentStep

  return (
    <MainLayout>
      <main className="min-h-screen overflow-x-hidden bg-[#1f1f1f] text-white xl:h-[100dvh] xl:overflow-hidden">
        <div className="relative min-h-screen overflow-hidden xl:h-full">
          <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:48px_48px]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(100,198,194,0.08),transparent_55%),radial-gradient(circle_at_80%_10%,rgba(255,255,255,0.03),transparent_45%)]" />

          <div className="relative mx-auto flex w-full max-w-[1440px] items-start px-3 py-3 sm:px-4 sm:py-4 xl:h-full xl:items-center xl:px-6">
            <div className="w-full overflow-hidden rounded-md border border-white/10 bg-[#262626]/85 shadow-[0_20px_80px_rgba(0,0,0,0.35)] xl:h-full xl:max-h-[calc(100dvh-2rem)]">
              <div className="grid h-full xl:grid-cols-[minmax(320px,0.95fr)_minmax(0,1.25fr)]">
                <SignUpBrandPanel />

                <section className="flex items-start justify-center bg-[#2b2b2b]/70 xl:min-h-0 xl:items-center">
                  <div className="w-full max-w-[620px] p-4 sm:p-5 xl:max-h-full xl:overflow-y-auto xl:p-6">
                    <AuthModeSwitch />

                    {currentStep !== 'success' ? (
                      <>
                        <SignupStepProgress activeStep={activeStepKey} />

                        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/90">
                              Create Account
                            </p>
                            <h1 className="mt-1 text-xl font-semibold italic text-white sm:text-2xl">
                              Sign up for Challenge
                            </h1>
                            <p className="mt-1 text-sm leading-5 text-white/60">
                              Complete the steps below to register your blader account.
                            </p>
                          </div>
                          <Link
                            to={routePaths.home}
                            className="inline-flex items-center gap-1 rounded-sm border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-white/80 transition hover:bg-black/35 lg:hidden"
                          >
                            <ArrowLeft className="size-3.5" aria-hidden="true" />
                            Home
                          </Link>
                        </div>

                        {currentStep === 'account' ? (
                          <div className="mb-3">
                            <div className="grid gap-2 sm:grid-cols-2">
                              <SocialAuthButton
                                label="Google"
                                icon={<Chrome className="size-4" aria-hidden="true" />}
                                className="border-white/20 bg-black/20"
                              />
                              <SocialAuthButton
                                label="Facebook"
                                icon={<Facebook className="size-4" aria-hidden="true" />}
                                className="border-blue-400/30 bg-blue-400/15 hover:bg-blue-400/20"
                              />
                            </div>
                            <div className="mt-3 flex items-center gap-3">
                              <div className="h-px flex-1 bg-white/10" />
                              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                                Or
                              </span>
                              <div className="h-px flex-1 bg-white/10" />
                            </div>
                        </div>
                        ) : null}
                        <div className="space-y-3">
                          {currentStep === 'account' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              <TextField
                                id="signup-blader-name"
                                label="Blader Name"
                                autoComplete="username"
                                placeholder="Enter blader name"
                                value={form.bladerName}
                                onChange={(value) => setFieldValue('bladerName', value)}
                                error={fieldErrors.bladerName}
                              />
                              <TextField
                                id="signup-email"
                                label="Email"
                                type="email"
                                autoComplete="email"
                                placeholder="you@example.com"
                                value={form.email}
                                onChange={(value) => setFieldValue('email', value)}
                                error={fieldErrors.email}
                              />
                              <TextField
                                id="signup-password"
                                label="Password"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Create a password"
                                value={form.password}
                                onChange={(value) => setFieldValue('password', value)}
                                error={fieldErrors.password}
                              />
                              <TextField
                                id="signup-password-confirmation"
                                label="Password Confirmation"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Confirm password"
                                value={form.passwordConfirmation}
                                onChange={(value) => setFieldValue('passwordConfirmation', value)}
                                error={fieldErrors.passwordConfirmation}
                              />
                            </div>
                          ) : null}

                          {currentStep === 'identity' ? (
                            <div className="grid gap-4">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <TextField
                                  id="signup-first-name"
                                  label="First Name"
                                  autoComplete="given-name"
                                  placeholder="First name"
                                  value={form.firstName}
                                  onChange={(value) => setFieldValue('firstName', value)}
                                  error={fieldErrors.firstName}
                                />
                                <TextField
                                  id="signup-last-name"
                                  label="Last Name"
                                  autoComplete="family-name"
                                  placeholder="Last name"
                                  value={form.lastName}
                                  onChange={(value) => setFieldValue('lastName', value)}
                                  error={fieldErrors.lastName}
                                />
                                <TextField
                                  id="signup-birthday"
                                  label="Birthday"
                                  type="date"
                                  autoComplete="bday"
                                  value={form.birthday}
                                  onChange={(value) => setFieldValue('birthday', value)}
                                  error={fieldErrors.birthday}
                                />
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65">
                                  Gender
                                </label>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                  {[
                                    { value: 'male', label: 'Male' },
                                    { value: 'female', label: 'Female' },
                                    {
                                      value: 'do_not_specify',
                                      label: 'Do Not Specify',
                                    },
                                  ].map((option) => (
                                    <button
                                      key={option.value}
                                      type="button"
                                      onClick={() =>
                                        setFieldValue(
                                          'gender',
                                          option.value as SignupFormState['gender'],
                                        )
                                      }
                                      className={cn(
                                        'inline-flex h-10 items-center justify-center rounded-sm border px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                                        form.gender === option.value
                                          ? 'border-bleyd-accent/40 bg-bleyd-accent/18 text-bleyd-accent'
                                          : 'border-white/10 bg-black/20 text-white/70 hover:border-white/15 hover:bg-white/5',
                                      )}
                                    >
                                      {option.label}
                                    </button>
                                  ))}
                                </div>
                                <FieldErrorText message={fieldErrors.gender} />
                              </div>
                        </div>
                          ) : null}

                          {currentStep === 'location' ? (
                            <div className="space-y-4">
                              <SelectField
                                id="signup-region"
                                label="Region"
                                value={form.regionId}
                                onChange={(value) => setFieldValue('regionId', value)}
                                options={regionsQuery.data ?? []}
                                placeholder="Select region"
                                loading={regionsQuery.isLoading}
                                disabled={regionsQuery.isLoading}
                                error={fieldErrors.regionId}
                              />
                              <SelectField
                                id="signup-province"
                                label="Province"
                                value={form.provinceId}
                                onChange={(value) => setFieldValue('provinceId', value)}
                                options={provincesQuery.data ?? []}
                                placeholder={
                                  form.regionId ? 'Select province' : 'Select a region first'
                                }
                                loading={provincesQuery.isLoading}
                                disabled={!form.regionId || provincesQuery.isLoading}
                                error={fieldErrors.provinceId}
                              />
                              <SelectField
                                id="signup-city"
                                label="City"
                                value={form.cityId}
                                onChange={(value) => setFieldValue('cityId', value)}
                                options={citiesQuery.data ?? []}
                                placeholder={
                                  form.provinceId ? 'Select city' : 'Select a province first'
                                }
                                loading={citiesQuery.isLoading}
                                disabled={!form.provinceId || citiesQuery.isLoading}
                                error={fieldErrors.cityId}
                              />
                            </div>
                          ) : null}

                          {currentStep === 'agreements' ? (
                            <div className="space-y-4">
                              <div className="rounded-sm border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/65">
                                Review your details, then confirm the agreements to create
                                your account.
                              </div>

                              <div className="grid gap-2 rounded-sm border border-white/10 bg-black/20 p-3 text-sm">
                                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                  <span className="text-white/55">Blader Name</span>
                                  <span className="font-semibold text-white/90">
                                    {form.bladerName || '—'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                  <span className="text-white/55">Email</span>
                                  <span className="truncate font-semibold text-white/90">
                                    {form.email || '—'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                  <span className="text-white/55">Name</span>
                                  <span className="font-semibold text-white/90">
                                    {[form.firstName, form.lastName].filter(Boolean).join(' ') || '—'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                  <span className="text-white/55">Birthday</span>
                                  <span className="font-semibold text-white/90">
                                    {form.birthday || '—'}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-2 border-t border-white/10 pt-4">
                                <ConsentRow
                                  id="signup-terms"
                                  checked={consents.terms}
                                  onChange={(checked) => {
                                    setConsents((prev) => ({ ...prev, terms: checked }))
                                    setFieldErrors((prev) => {
                                      const next = { ...prev }
                                      delete next.consents
                                      return next
                                    })
                                  }}
                                >
                                  I agree to the{' '}
                                  <span className="text-bleyd-accent">Terms and Conditions</span>{' '}
                                  and{' '}
                                  <span className="text-bleyd-accent">Privacy Policy</span>
                                  .
                                </ConsentRow>
                                <ConsentRow
                                  id="signup-underage"
                                  checked={consents.underage}
                                  onChange={(checked) => {
                                    setConsents((prev) => ({ ...prev, underage: checked }))
                                    setFieldErrors((prev) => {
                                      const next = { ...prev }
                                      delete next.consents
                                      return next
                                    })
                                  }}
                                >
                                  I agree to the{' '}
                                  <span className="text-bleyd-accent">Underage Registration Agreement</span>{' '}
                                  (For users Under 18).
                                </ConsentRow>
                                <FieldErrorText message={fieldErrors.consents} />
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            {currentStep !== 'account' ? (
                              <button
                                type="button"
                                onClick={handlePreviousStep}
                                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-white/10 bg-black/20 px-4 text-sm font-semibold text-white/85 transition hover:bg-black/30 sm:min-w-[7rem] sm:w-auto"
                              >
                                Back
                              </button>
                            ) : null}
                            {currentStep !== 'agreements' ? (
                              <button
                                type="button"
                                onClick={handleNextStep}
                                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/18 px-4 text-sm font-semibold text-bleyd-accent transition hover:bg-bleyd-accent/24 sm:min-w-[8.5rem] sm:w-auto"
                              >
                                Next Step
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleSubmitRegistration}
                                disabled={registering}
                                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-bleyd-accent/45 bg-bleyd-accent/90 px-4 text-sm font-extrabold uppercase tracking-[0.08em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-70 sm:min-w-[11rem] sm:w-auto"
                              >
                                {registering ? (
                                  <>
                                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                    Creating…
                                  </>
                                ) : (
                                  'Create Account'
                                )}
                              </button>
                            )}
                          </div>

                          <div className="rounded-sm border border-white/10 bg-black/20 px-3 py-2">
                            <button
                              type="button"
                              onClick={handleResendVerification}
                              disabled={resendingVerification}
                              className="text-left text-sm leading-5 text-white/60 transition hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Already registered but not verified?{' '}
                              <span className="font-semibold text-bleyd-accent underline underline-offset-2">
                                {resendingVerification
                                  ? 'Sending…'
                                  : 'Resend email verification'}
                              </span>
                            </button>
                          </div>
                        </div>

                        <p className="mt-2 text-center text-sm text-white/60">
                          Already have an account?{' '}
                          <Link
                            to={routePaths.login}
                            className="font-semibold text-bleyd-accent hover:underline"
                          >
                            Log in
                          </Link>
                        </p>
                      </>
                    ) : (
                      <div className="py-4">
                        <div className="mb-5 rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/10 p-4">
                          <div className="flex items-start gap-3">
                            <CheckCircle2
                              className="mt-0.5 size-5 text-bleyd-accent"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent">
                                Registration Complete
                              </p>
                              <h1 className="mt-1 text-2xl font-semibold italic text-white">
                                Welcome, {registered?.user.blader_name ?? form.bladerName}!
                              </h1>
                              <p className="mt-2 text-sm leading-6 text-white/70">
                                {registered?.message ??
                                  'Your account was created successfully. Verify your email before logging in.'}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="rounded-sm border border-white/10 bg-black/20 p-4">
                            <div className="grid gap-2 text-sm">
                              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                <span className="text-white/55">Blader Name</span>
                                <span className="font-semibold text-white/90">
                                  {registered?.user.blader_name ?? form.bladerName}
                                </span>
                              </div>
                              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                <span className="text-white/55">Email</span>
                                <span className="truncate font-semibold text-white/90">
                                  {registered?.user.email ?? form.email}
                                </span>
                              </div>
                              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                <span className="text-white/55">Role</span>
                                <span className="font-semibold text-white/90">
                                  {registered?.user.roles?.[0] ?? 'player'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="rounded-sm border border-white/10 bg-black/20 p-4 text-sm text-white/65">
                            Verify your email, then sign in to finish setting up your blader profile and preferences.
                          </div>

                          <div className="flex flex-col gap-3 sm:flex-row">
                            <button
                              type="button"
                              onClick={handleResendVerification}
                              disabled={resendingVerification}
                              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white/90 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
                            >
                              {resendingVerification ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                              ) : null}
                              {resendingVerification
                                ? 'Sending…'
                                : 'Resend Email Verification'}
                            </button>
                            <Link
                              to={routePaths.login}
                              className="inline-flex h-11 w-full items-center justify-center rounded-sm border border-bleyd-accent/45 bg-bleyd-accent/90 px-4 text-sm font-bold uppercase tracking-[0.08em] text-black transition hover:bg-[#7bd7d3] sm:w-auto"
                            >
                              Go to Login
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </div>
      </main>
    </MainLayout>
  )
}

export default SignupPage
