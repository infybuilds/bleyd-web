import axios from 'axios'

/**
 * Extracts a human-readable error message from API errors.
 * Handles both AxiosError (from apiAxios) and plain Error (from apiRequest/fetch).
 */
export function resolveApiErrorMessage(
  error: unknown,
  fallback = 'Unable to process request right now.',
): string {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as
      | { message?: string; errors?: Record<string, string[] | string> }
      | string
      | undefined

    if (typeof payload === 'object' && payload !== null) {
      if (payload.errors) {
        const firstError = Object.values(payload.errors)
          .flatMap((entry) => (Array.isArray(entry) ? entry : [String(entry)]))
          .map((item) => String(item).trim())
          .find(Boolean)

        if (firstError) {
          return firstError
        }
      }

      if (typeof payload.message === 'string' && payload.message.trim()) {
        return payload.message.trim()
      }
    }

    if (typeof payload === 'string' && payload.trim()) {
      return payload.trim()
    }

    if (error.message?.trim()) {
      return error.message.trim()
    }

    return fallback
  }

  if (error instanceof Error) {
    const raw = error.message?.trim()
    if (!raw) {
      return fallback
    }

    // apiRequest() now extracts JSON messages, but handle legacy raw JSON as fallback.
    try {
      const parsed = JSON.parse(raw) as
        | { message?: string; errors?: Record<string, string[] | string> }
        | null

      if (parsed?.errors) {
        const firstError = Object.values(parsed.errors)
          .flatMap((entry) => (Array.isArray(entry) ? entry : [String(entry)]))
          .map((item) => String(item).trim())
          .find(Boolean)

        if (firstError) {
          return firstError
        }
      }

      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim()
      }
    } catch {
      // Not JSON — use raw message as-is.
    }

    return raw
  }

  return fallback
}
