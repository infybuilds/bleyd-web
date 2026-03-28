import type { FormEvent } from 'react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { MainLayout } from '../components/layouts/MainLayout'
import { Button } from '../components/ui/button'
import { PasswordInput } from '../components/ui/password-input'
import { AuthApiError, resetPassword } from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const email = searchParams.get('email')?.trim() ?? ''
  const hasRequiredParams = token.length > 0 && email.length > 0

  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmationError, setConfirmationError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const decodedEmail = useMemo(() => {
    try {
      return decodeURIComponent(email)
    } catch {
      return email
    }
  }, [email])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordError(null)
    setConfirmationError(null)
    setSubmitError(null)

    if (!hasRequiredParams) {
      setSubmitError('Invalid reset link. Please request a new password reset email.')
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
      await resetPassword({
        email: decodedEmail,
        token,
        password,
        password_confirmation: passwordConfirmation,
      })

      navigate(`${routePaths.login}?reset=1`, { replace: true })
    } catch (error: unknown) {
      if (error instanceof AuthApiError) {
        setSubmitError(error.message)
        if (error.fieldErrors.password?.[0]) {
          setPasswordError(error.fieldErrors.password[0])
        }
        if (error.fieldErrors.email?.[0] && !passwordError) {
          setPasswordError(error.fieldErrors.email[0])
        }
      } else if (error instanceof Error) {
        setSubmitError(error.message)
      } else {
        setSubmitError('Unable to reset password right now.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <MainLayout>
      <main className="min-h-screen bg-[#1f1f1f] px-3 py-10 text-white sm:px-6 sm:py-16">
        <div className="mx-auto w-full max-w-md">
          <section className="rounded-md border border-white/10 bg-[#262626]/85 p-6 shadow-[0_20px_80px_rgba(0,0,0,0.35)] sm:p-7">
            <div className="mb-6 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/90">
                Account Recovery
              </p>
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">Reset Password</h1>
              <p className="text-sm leading-6 text-white/65">
                Set a new password for <span className="text-white/85">{decodedEmail || 'your account'}</span>.
              </p>
            </div>

            {!hasRequiredParams ? (
              <div className="rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5 text-sm text-amber-100/90">
                Invalid reset link. Please request a new reset email.
              </div>
            ) : null}

            {submitError ? (
              <div className="mb-4 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5 text-sm text-amber-100/90">
                {submitError}
              </div>
            ) : null}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-password"
                  className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                >
                  New Password
                </label>
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  placeholder="Enter your new password"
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
                  htmlFor="reset-password-confirmation"
                  className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                >
                  Confirm Password
                </label>
                <PasswordInput
                  id="reset-password-confirmation"
                  autoComplete="new-password"
                  placeholder="Confirm your new password"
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
                disabled={isSubmitting || !hasRequiredParams}
                size="lg"
                className="w-full rounded-sm text-sm font-extrabold uppercase tracking-[0.08em]"
              >
                {isSubmitting ? 'Resetting Password…' : 'Reset Password'}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-white/60">
              Need a new link?{' '}
              <Link className="font-semibold text-bleyd-accent hover:underline" to={routePaths.forgotPassword}>
                Request reset email
              </Link>
            </p>
          </section>
        </div>
      </main>
    </MainLayout>
  )
}

export default ResetPasswordPage
