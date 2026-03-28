import type { FormEvent } from 'react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'

import { MainLayout } from '../components/layouts/MainLayout'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { AuthApiError, forgotPassword } from '../features/auth/services/authService'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<'success' | 'error'>('success')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailError(null)
    setStatusMessage(null)

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setEmailError('Email is required.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await forgotPassword({ email: trimmedEmail })
      setStatusTone('success')
      setStatusMessage(response.message)
    } catch (error: unknown) {
      setStatusTone('error')
      if (error instanceof AuthApiError) {
        setStatusMessage(error.message)
        if (error.fieldErrors.email?.[0]) {
          setEmailError(error.fieldErrors.email[0])
        }
      } else if (error instanceof Error) {
        setStatusMessage(error.message)
      } else {
        setStatusMessage('Unable to send reset instructions right now.')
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
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">Forgot Password</h1>
              <p className="text-sm leading-6 text-white/65">
                Enter your email address and we will send a reset link.
              </p>
            </div>

            {statusMessage ? (
              <div
                className={cn(
                  'mb-4 rounded-sm border px-3 py-2.5 text-sm',
                  statusTone === 'success'
                    ? 'border-emerald-400/25 bg-emerald-400/8 text-emerald-200'
                    : 'border-amber-400/20 bg-amber-300/5 text-amber-100/90',
                )}
              >
                {statusMessage}
              </div>
            ) : null}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <label
                  htmlFor="forgot-password-email"
                  className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/65"
                >
                  Email Address
                </label>
                <Input
                  id="forgot-password-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={cn(
                    'h-11 rounded-sm border-white/10 bg-black/35 text-white placeholder:text-white/30 focus-visible:ring-bleyd-accent/30',
                    emailError && 'border-amber-400/35 focus-visible:ring-amber-300/20',
                  )}
                />
                {emailError ? <p className="text-xs text-amber-200/90">{emailError}</p> : null}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                size="lg"
                className="w-full rounded-sm text-sm font-extrabold uppercase tracking-[0.08em]"
              >
                {isSubmitting ? 'Sending Link…' : 'Send Reset Link'}
              </Button>
            </form>

            <div className="mt-4 flex flex-col items-start gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Link
                to={routePaths.login}
                className="text-sm font-semibold text-bleyd-accent hover:underline"
              >
                Back to Login
              </Link>
              <span className="inline-flex items-center gap-1 text-xs text-white/55">
                <MailCheck className="size-3.5" aria-hidden="true" />
                Email link delivery
              </span>
            </div>
          </section>
        </div>
      </main>
    </MainLayout>
  )
}

export default ForgotPasswordPage
