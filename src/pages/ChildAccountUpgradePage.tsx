import type { FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { Loader2 } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { Button } from '../components/ui/button'
import { PasswordInput } from '../components/ui/password-input'
import {
  AuthApiError,
  completeChildAccountUpgrade,
  fetchChildAccountUpgradeClaim,
  type ChildAccountUpgradeSummary,
} from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { useAppSelector } from '../store/hooks'
import { cn } from '../utils/cn'

export function ChildAccountUpgradePage() {
  const authSession = useAppSelector((state) => state.auth)
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const hasToken = token.length > 0

  const [claim, setClaim] = useState<ChildAccountUpgradeSummary | null>(null)
  const [isLoadingClaim, setIsLoadingClaim] = useState(true)
  const [claimError, setClaimError] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmationError, setConfirmationError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccessMessage, setSubmitSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let isCancelled = false

    if (!hasToken) {
      setClaim(null)
      setClaimError('Invalid account upgrade link. Please request a new one.')
      setIsLoadingClaim(false)
      return () => {
        isCancelled = true
      }
    }

    setIsLoadingClaim(true)
    setClaimError(null)

    void fetchChildAccountUpgradeClaim(token)
      .then((result) => {
        if (isCancelled) {
          return
        }

        setClaim(result)
      })
      .catch((error) => {
        if (isCancelled) {
          return
        }

        setClaimError(error instanceof Error ? error.message : 'Unable to load this account upgrade link.')
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingClaim(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [hasToken, token])

  const formattedExpiry = useMemo(() => {
    if (!claim?.expires_at) {
      return null
    }

    const parsed = new Date(claim.expires_at)
    if (Number.isNaN(parsed.getTime())) {
      return null
    }

    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(parsed)
  }, [claim?.expires_at])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setPasswordError(null)
    setConfirmationError(null)
    setSubmitError(null)

    if (!hasToken) {
      setSubmitError('Invalid account upgrade link. Please request a new one.')
      return
    }

    if (!password) {
      setPasswordError('Password is required.')
      return
    }

    if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.')
      return
    }

    if (!passwordConfirmation) {
      setConfirmationError('Please confirm your password.')
      return
    }

    if (password !== passwordConfirmation) {
      setConfirmationError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await completeChildAccountUpgrade({
        token,
        password,
        password_confirmation: passwordConfirmation,
      })

      setSubmitSuccessMessage(response.message)
      setClaim(response.data)
      setPassword('')
      setPasswordConfirmation('')
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setSubmitError(error.message)
        if (error.fieldErrors.password?.[0]) {
          setPasswordError(error.fieldErrors.password[0])
        }
      } else if (error instanceof Error) {
        setSubmitError(error.message)
      } else {
        setSubmitError('Unable to complete this account upgrade right now.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const isSuccess = submitSuccessMessage !== null

  return (
    <MainLayout>
      <main className="min-h-screen bg-[#1f1f1f] px-3 py-10 text-white sm:px-6 sm:py-16">
        <div className="mx-auto w-full max-w-md">
          <section className="rounded-md border border-white/10 bg-[#262626]/85 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)] sm:p-7">
            <div className="mb-6 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/90">
                Account Upgrade
              </p>
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">Claim Adult Account</h1>
              <p className="text-sm leading-6 text-white/65">
                Finish creating the independent Bleyd login for{' '}
                <span className="text-white/85">{claim?.child_profile.blader_name ?? 'this blader'}</span>.
              </p>
            </div>

            {isLoadingClaim ? (
              <div className="flex items-center gap-2 rounded-sm border border-white/10 bg-black/30 px-3 py-3 text-sm text-white/75">
                <Loader2 className="size-4 animate-spin text-bleyd-accent" aria-hidden="true" />
                Validating upgrade link…
              </div>
            ) : claimError ? (
              <div className="rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5 text-sm text-amber-100/90">
                {claimError}
              </div>
            ) : isSuccess ? (
              <div className="space-y-4">
                <div className="rounded-sm border border-bleyd-accent/20 bg-bleyd-accent/8 px-3 py-3 text-sm text-white/85">
                  {submitSuccessMessage}
                </div>
                <div className="rounded-sm border border-white/10 bg-black/25 px-3 py-3 text-sm text-white/65">
                  {authSession.isAuthenticated
                    ? 'This browser is still signed into the parent account. Sign out or use a separate browser/private window before logging into the upgraded account.'
                    : 'The upgraded account is ready to sign in.'}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {!authSession.isAuthenticated ? (
                    <Link
                      to={`${routePaths.login}?upgrade=1`}
                      className="inline-flex min-w-40 w-full items-center justify-center gap-2 rounded-xl border border-bleyd-accent/70 bg-bleyd-accent px-5 text-sm font-extrabold uppercase tracking-[0.08em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:w-auto"
                    >
                      Go to Login
                    </Link>
                  ) : (
                    <Link
                      to={routePaths.dashboard}
                      className="inline-flex min-w-40 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 text-sm font-extrabold uppercase tracking-[0.08em] text-white/80 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:w-auto"
                    >
                      Return to Dashboard
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="mb-4 rounded-sm border border-white/10 bg-black/25 px-3 py-3 text-sm text-white/65">
                  <p className="font-medium text-white/85">
                    Blader: {claim?.child_profile.blader_name ?? 'Unknown'}
                  </p>
                  {formattedExpiry ? (
                    <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">
                      Link expires {formattedExpiry}
                    </p>
                  ) : null}
                </div>

                {submitError ? (
                  <div className="mb-4 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5 text-sm text-amber-100/90">
                    {submitError}
                  </div>
                ) : null}

                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="child-account-upgrade-password"
                      className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                    >
                      New Password
                    </label>
                    <PasswordInput
                      id="child-account-upgrade-password"
                      autoComplete="new-password"
                      placeholder="Create a password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className={cn(
                        'h-11 rounded-sm border-white/10 bg-black/35 text-white placeholder:text-white/30 focus-visible:ring-bleyd-accent/30',
                        passwordError && 'border-amber-400/35 focus-visible:ring-amber-300/20',
                      )}
                    />
                    {passwordError ? <p className="text-xs text-amber-200/90">{passwordError}</p> : null}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="child-account-upgrade-password-confirmation"
                      className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                    >
                      Confirm Password
                    </label>
                    <PasswordInput
                      id="child-account-upgrade-password-confirmation"
                      autoComplete="new-password"
                      placeholder="Confirm the password"
                      value={passwordConfirmation}
                      onChange={(event) => setPasswordConfirmation(event.target.value)}
                      className={cn(
                        'h-11 rounded-sm border-white/10 bg-black/35 text-white placeholder:text-white/30 focus-visible:ring-bleyd-accent/30',
                        confirmationError && 'border-amber-400/35 focus-visible:ring-amber-300/20',
                      )}
                    />
                    {confirmationError ? <p className="text-xs text-amber-200/90">{confirmationError}</p> : null}
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting || !hasToken}
                    size="lg"
                    className="w-full rounded-sm text-sm font-extrabold uppercase tracking-[0.08em]"
                  >
                    {isSubmitting ? 'Completing Upgrade…' : 'Complete Account Upgrade'}
                  </Button>
                </form>
              </>
            )}

            <p className="mt-4 text-center text-sm text-white/60">
              Need a different account?{' '}
              <Link className="font-semibold text-bleyd-accent hover:underline" to={routePaths.home}>
                Return home
              </Link>
            </p>
          </section>
        </div>
      </main>
    </MainLayout>
  )
}

export default ChildAccountUpgradePage
