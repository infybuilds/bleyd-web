import { useCallback, useEffect, useRef, useState } from 'react'

import { fetchAppealMessages, type AppealChatMessage } from '../services/appealChatService'

const POLL_INTERVAL_MS = 5000

type UseAppealChatPollingResult = {
  messages: AppealChatMessage[]
  isLoading: boolean
  error: string | null
  refetch: () => void
}

export function useAppealChatPolling(
  reportId: number | null,
  token: string | null,
): UseAppealChatPollingResult {
  const [messages, setMessages] = useState<AppealChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<number | null>(null)
  const isMountedRef = useRef(true)

  const fetchOnce = useCallback(
    async (signal?: AbortSignal) => {
      if (!reportId || !token) {
        return
      }

      try {
        const result = await fetchAppealMessages(reportId, token, signal)
        if (!isMountedRef.current) {
          return
        }

        setMessages(result.data)
        setError(null)
      } catch (err: unknown) {
        if (!isMountedRef.current) {
          return
        }

        if (err instanceof DOMException && err.name === 'AbortError') {
          return
        }

        setError(err instanceof Error ? err.message : 'Unable to load messages.')
      }
    },
    [reportId, token],
  )

  const refetch = useCallback(() => {
    void fetchOnce()
  }, [fetchOnce])

  useEffect(() => {
    isMountedRef.current = true

    if (!reportId || !token) {
      setMessages([])
      setError(null)
      return
    }

    setIsLoading(true)
    setError(null)

    const controller = new AbortController()

    void fetchOnce(controller.signal).finally(() => {
      if (isMountedRef.current) {
        setIsLoading(false)
      }
    })

    intervalRef.current = window.setInterval(() => {
      void fetchOnce()
    }, POLL_INTERVAL_MS)

    return () => {
      isMountedRef.current = false
      controller.abort()
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [reportId, token, fetchOnce])

  return { messages, isLoading, error, refetch }
}
