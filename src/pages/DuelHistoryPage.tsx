import { useEffect, useState } from 'react'

import { Badge } from '../components/ui/badge'
import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { DuelHistorySection } from '../features/home/components/DuelHistorySection'
import {
  fetchDuelHistory,
  type DuelHistoryItem,
} from '../features/home/services/homepageService'
import { useAppSelector } from '../store/hooks'

export function DuelHistoryPage() {
  const authSession = useAppSelector((state) => state.auth)
  const token = authSession.token
  const isMissingToken = !token
  const [items, setItems] = useState<DuelHistoryItem[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(() =>
    token ? 'loading' : 'idle',
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!token) {
      return
    }

    const controller = new AbortController()

    fetchDuelHistory(token, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }

        setItems(result.data)
        setStatus('success')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        setErrorMessage(error instanceof Error ? error.message : 'Unable to load duel history.')
        setStatus('error')
      })

    return () => controller.abort()
  }, [authSession.userId, token, reloadKey])

  function handleRetry() {
    setStatus('loading')
    setErrorMessage(null)
    setReloadKey((value) => value + 1)
  }

  return (
    <MainLayout>
      <div className="mx-auto min-h-screen w-full max-w-[1200px] px-2 py-3 sm:px-3 sm:py-4">
        <SiteNavbar />

        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-3">
            <div className="max-w-2xl space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-bleyd-accent/80">
                Competitive Log
              </p>
              <h1 className="font-display text-lg tracking-[0.08em] text-white text-balance sm:text-xl">
                Duel History
              </h1>
              <p className="text-sm leading-6 text-white/62">
                Review recent results, point swings, and unresolved matches in a layout tuned for both
                large screens and smaller devices.
              </p>
            </div>
            <div aria-live="polite">
              <Badge tone={status === 'error' ? 'warning' : 'accent'}>
                {status === 'loading' ? 'Syncing…' : `${items.length} Logged`}
              </Badge>
            </div>
          </div>

          <div className="mt-3">
            <DuelHistorySection
              items={isMissingToken ? [] : items}
              status={isMissingToken ? 'success' : status}
              errorMessage={isMissingToken ? 'Authentication required.' : errorMessage}
              onRetry={handleRetry}
            />
          </div>
        </section>
      </div>
    </MainLayout>
  )
}

export default DuelHistoryPage
