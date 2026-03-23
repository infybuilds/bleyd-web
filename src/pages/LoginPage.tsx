import type { FormEvent, ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import {
  Chrome,
  Facebook,
  KeyRound,
  ShieldCheck,
} from 'lucide-react'

import bleydTextDarkMode from '../assets/branding/bleyd-text-dark-mode.png'
import logoDarkMode from '../assets/branding/logo-dark-mode.png'
import { MainLayout } from '../components/layouts/MainLayout'
import { PasswordInput } from '../components/ui/password-input'
import {
  AuthApiError,
  loginUser,
  resendVerificationEmail,
} from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { useAppDispatch } from '../store/hooks'
import { signInSuccess } from '../store/slices/authSlice'
import { cn } from '../utils/cn'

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
      className={cn(
        'inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-white/15 bg-white/5 px-4 text-sm font-semibold text-white/90 transition hover:border-white/25 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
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

function FormField({
  id,
  label,
  type = 'text',
  autoComplete,
  placeholder,
  value,
  onChange,
  errorMessage,
}: {
  id: string
  label: string
  type?: string
  autoComplete?: string
  placeholder?: string
  value?: string
  onChange?: (value: string) => void
  errorMessage?: string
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
        placeholder={placeholder}
        value={value}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className={cn(
          'h-11 w-full rounded-sm border border-white/10 bg-black/35 px-3 text-sm text-white placeholder:text-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-2 focus:ring-bleyd-accent/30',
          errorMessage && 'border-amber-400/35 focus:border-amber-300/40 focus:ring-amber-300/20',
        )}
      />
      {errorMessage ? <p className="text-xs text-amber-200/90">{errorMessage}</p> : null}
    </div>
  )
}

function LoginBrandPanel() {
  return (
    <section className="relative hidden h-full min-h-0 overflow-hidden bg-[#262626]/70 p-6 text-white lg:flex lg:flex-col lg:border-r lg:border-white/10">
      <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(255,255,255,0.15)_1px,transparent_1px)] [background-size:6px_6px]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(100,198,194,0.12),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(100,198,194,0.08),transparent_45%)]" />

      <div className="relative flex items-center">
        <img
          src={bleydTextDarkMode}
          alt="Bleyd"
          width={220}
          height={48}
          className="h-10 w-auto object-contain"
        />
      </div>

      <div className="relative mt-10 space-y-4">
        <div className="inline-flex items-center gap-2 rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-3 py-2">
          <ShieldCheck className="size-4 text-bleyd-accent" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
            Duel Ready
          </span>
        </div>

        <div className="max-w-md space-y-2">
          <h1 className="font-display text-3xl uppercase tracking-[0.08em] text-white xl:text-4xl">
            Login
          </h1>
          <p className="text-sm leading-6 text-white/65">
            Sign in to open your dashboard and continue Duel and tournament activity.
          </p>
        </div>

        <div className="rounded-sm border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/70">
          Fast sign-in entry for players and organizers.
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
    <div className="mb-5 rounded-sm border border-white/10 bg-black/30 p-1">
      <div className="grid grid-cols-2 gap-1">
        <div className="inline-flex h-10 items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/20 text-sm font-semibold text-bleyd-accent">
          Login
        </div>
        <Link
          to={routePaths.signup}
          className="inline-flex h-10 items-center justify-center rounded-sm border border-transparent bg-transparent text-sm font-semibold text-white/75 transition hover:border-white/10 hover:bg-white/5"
        >
          Sign Up
        </Link>
      </div>
    </div>
  )
}

function isValidEmail(value: string) {
  return /\S+@\S+\.\S+/.test(value.trim())
}

export function LoginPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const verifiedParam = searchParams.get('verified')
  const resetParam = searchParams.get('reset')
  const statusBanner = useMemo(() => {
    if (resetParam === '1') {
      return { tone: 'success' as const, message: 'Password reset successful. You can now sign in.' }
    }
    if (verifiedParam === '1') {
      return { tone: 'success' as const, message: 'Email verified successfully! You can now sign in.' }
    }
    if (verifiedParam === 'invalid') {
      return { tone: 'warning' as const, message: 'Invalid or expired verification link. Please request a new one.' }
    }
    return null
  }, [resetParam, verifiedParam])
  const [loginValue, setLoginValue] = useState('')
  const [passwordValue, setPasswordValue] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitErrorMessage, setSubmitErrorMessage] = useState<string | null>(null)
  const [loginFieldError, setLoginFieldError] = useState<string | null>(null)
  const [passwordFieldError, setPasswordFieldError] = useState<string | null>(null)
  const [showResendVerification, setShowResendVerification] = useState(false)
  const [isResendingVerification, setIsResendingVerification] = useState(false)
  const [resendVerificationMessage, setResendVerificationMessage] = useState<string | null>(null)
  const [resendVerificationTone, setResendVerificationTone] = useState<'muted' | 'warning'>('muted')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitErrorMessage(null)
    setLoginFieldError(null)
    setPasswordFieldError(null)
    setShowResendVerification(false)
    setResendVerificationMessage(null)

    const trimmedLogin = loginValue.trim()

    if (!trimmedLogin) {
      setLoginFieldError('Login is required.')
      return
    }

    if (!passwordValue) {
      setPasswordFieldError('Password is required.')
      return
    }

    setIsSubmitting(true)

    try {
      const result = await loginUser({
        login: trimmedLogin,
        password: passwordValue,
        device_name: 'bleyd-web',
      })

      dispatch(
        signInSuccess({
          accessToken: result.access_token,
          account: result.account,
          activeProfile: result.active_profile,
          profiles: result.profiles,
          user: result.user,
          remember: rememberMe,
        }),
      )

      const isAdmin = result.user.capabilities?.can_access_admin_panel === true

      if (isAdmin) {
        navigate(routePaths.admin, { replace: true })
        return
      }

      const redirectTo =
        (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ??
        routePaths.dashboard

      navigate(redirectTo, { replace: true })
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setSubmitErrorMessage(error.message)
        setShowResendVerification(error.verificationRequired)
        if (error.fieldErrors.login?.[0]) {
          setLoginFieldError(error.fieldErrors.login[0])
        }
        if (error.fieldErrors.password?.[0]) {
          setPasswordFieldError(error.fieldErrors.password[0])
        }
      } else if (error instanceof Error) {
        setSubmitErrorMessage(error.message)
      } else {
        setSubmitErrorMessage('Unable to sign in right now.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResendVerification() {
    const email = loginValue.trim()

    if (!isValidEmail(email)) {
      setResendVerificationTone('warning')
      setResendVerificationMessage('Enter your email address in the login field to resend verification.')
      return
    }

    setIsResendingVerification(true)
    setResendVerificationMessage(null)

    try {
      const response = await resendVerificationEmail(email)
      setResendVerificationTone('muted')
      setResendVerificationMessage(response.message)
    } catch (error: unknown) {
      setResendVerificationTone('warning')
      if (error instanceof AuthApiError) {
        setResendVerificationMessage(error.message)
      } else if (error instanceof Error) {
        setResendVerificationMessage(error.message)
      } else {
        setResendVerificationMessage('Unable to resend verification email.')
      }
    } finally {
      setIsResendingVerification(false)
    }
  }

  return (
    <MainLayout>
      <main className="min-h-screen overflow-x-hidden bg-[#1f1f1f] text-white lg:h-[100dvh] lg:overflow-hidden">
        <div className="relative min-h-screen overflow-hidden lg:h-full">
          <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:48px_48px]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(100,198,194,0.08),transparent_55%),radial-gradient(circle_at_80%_10%,rgba(255,255,255,0.03),transparent_45%)]" />

          <div className="relative mx-auto flex w-full max-w-[1440px] items-start px-3 py-3 sm:py-4 lg:h-full lg:items-center lg:px-6">
            <div className="w-full overflow-hidden rounded-md border border-white/10 bg-[#262626]/85 shadow-[0_20px_80px_rgba(0,0,0,0.35)] lg:h-full lg:max-h-[calc(100dvh-2rem)]">
              <div className="grid lg:h-full lg:min-h-0 lg:grid-cols-[minmax(320px,0.95fr)_minmax(0,1.25fr)]">
                <LoginBrandPanel />

                <section className="flex min-h-0 items-start justify-center bg-[#2b2b2b]/70 lg:items-center">
                  <div className="w-full max-w-[560px] p-5 sm:p-7 lg:max-h-full lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <AuthModeSwitch />
                    <div className="mb-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/90">
                        Welcome to Bleyd
                      </p>
                      <h1 className="mt-2 text-2xl font-semibold italic text-white sm:text-3xl">
                        Sign in
                      </h1>
                      <p className="mt-2 text-sm leading-6 text-white/60">
                        Use your account to access dashboard features.
                      </p>
                    </div>

                    {statusBanner ? (
                      <div
                        className={cn(
                          'mb-4 rounded-sm border px-3 py-2.5 text-sm',
                          statusBanner.tone === 'success'
                            ? 'border-emerald-400/25 bg-emerald-400/8 text-emerald-200'
                            : 'border-amber-400/20 bg-amber-300/5 text-amber-100/90',
                        )}
                      >
                        {statusBanner.message}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2">
                      <SocialAuthButton
                        label="Google"
                        icon={<Chrome className="size-4" aria-hidden="true" />}
                        className="h-10 justify-center border-white/20 bg-black/20 px-3 text-xs"
                      />

                      <SocialAuthButton
                        label="Facebook"
                        icon={<Facebook className="size-4" aria-hidden="true" />}
                        className="h-10 justify-center border-blue-400/30 bg-blue-400/15 px-3 text-xs hover:bg-blue-400/20"
                      />
                    </div>

                    <div className="my-5 flex items-center gap-3">
                      <div className="h-px flex-1 bg-white/10" />
                      <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                        Or
                      </span>
                      <div className="h-px flex-1 bg-white/10" />
                    </div>

                    <form className="space-y-4" onSubmit={handleSubmit}>
                      <div className="grid gap-4">
                        <FormField
                          id="login-email"
                          label="Email or Blader Name"
                          autoComplete="username"
                          placeholder="you@example.com"
                          value={loginValue}
                          onChange={(value) => {
                            setLoginValue(value)
                            setShowResendVerification(false)
                            setResendVerificationMessage(null)
                          }}
                          errorMessage={loginFieldError ?? undefined}
                        />
                        <div className="space-y-1.5">
                          <label
                            htmlFor="login-password"
                            className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                          >
                            Password
                          </label>
                          <PasswordInput
                            id="login-password"
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={passwordValue}
                            onChange={(event) => setPasswordValue(event.target.value)}
                            className={cn(
                              'h-11 rounded-sm border border-white/10 bg-black/35 px-3 text-sm text-white placeholder:text-white/30 focus-visible:border-bleyd-accent/50 focus-visible:ring-2 focus-visible:ring-bleyd-accent/30',
                              passwordFieldError && 'border-amber-400/35 focus-visible:border-amber-300/40 focus-visible:ring-amber-300/20',
                            )}
                          />
                          {passwordFieldError ? <p className="text-xs text-amber-200/90">{passwordFieldError}</p> : null}
                        </div>
                      </div>

                      {submitErrorMessage ? (
                        <div className="rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5 text-sm text-amber-100/90">
                          {submitErrorMessage}
                        </div>
                      ) : null}

                      {showResendVerification ? (
                        <div className="rounded-sm border border-white/10 bg-black/20 px-3 py-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-white/70">
                              Need another verification email?
                            </p>
                            <button
                              type="button"
                              onClick={handleResendVerification}
                              disabled={isResendingVerification}
                              className="inline-flex h-9 items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 px-3 text-xs font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:bg-bleyd-accent/16 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isResendingVerification ? 'Sending...' : 'Resend Verification'}
                            </button>
                          </div>
                          {resendVerificationMessage ? (
                            <p
                              className={cn(
                                'mt-2 text-sm',
                                resendVerificationTone === 'warning'
                                  ? 'text-amber-100/90'
                                  : 'text-white/70',
                              )}
                            >
                              {resendVerificationMessage}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <label
                          htmlFor="remember-me"
                          className="flex items-center gap-2 text-sm text-white/70"
                        >
                          <input
                            id="remember-me"
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(event) => setRememberMe(event.target.checked)}
                            className="size-4 rounded-sm border-white/20 bg-black/35 text-bleyd-accent focus:ring-2 focus:ring-bleyd-accent/40"
                          />
                          <span>Remember me</span>
                        </label>
                        <Link
                          to={routePaths.forgotPassword}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-bleyd-accent hover:underline"
                        >
                          <KeyRound className="size-4" aria-hidden="true" />
                          Forgot password?
                        </Link>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="mt-2 inline-flex h-12 w-full items-center justify-center rounded-sm border border-bleyd-accent/45 bg-bleyd-accent/90 px-4 text-sm font-extrabold uppercase tracking-[0.08em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                      >
                        {isSubmitting ? 'Signing In...' : 'Login'}
                      </button>
                    </form>

                    <div className="mt-4 rounded-sm border border-white/10 bg-black/20 px-3 py-2.5 text-xs text-white/60">
                      API login is enabled. Credentials are sent to the backend auth endpoint
                      and stored as a local/session token based on your “Remember me” choice.
                    </div>

                    <p className="mt-4 text-center text-sm text-white/60">
                      Don&apos;t have an account?{' '}
                      <Link
                        to={routePaths.signup}
                        className="font-semibold text-bleyd-accent hover:underline"
                      >
                        Sign up
                      </Link>
                    </p>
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

export default LoginPage
