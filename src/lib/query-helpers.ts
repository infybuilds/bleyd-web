function toAbortError(reason?: unknown) {
  if (reason instanceof DOMException && reason.name === 'AbortError') {
    return reason
  }

  if (reason instanceof Error && reason.name === 'AbortError') {
    return reason
  }

  return new DOMException('The operation was aborted.', 'AbortError')
}

export function withExternalAbortSignal<T>(
  promise: Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (!signal) {
    return promise
  }

  if (signal.aborted) {
    return Promise.reject(toAbortError(signal.reason))
  }

  return new Promise<T>((resolve, reject) => {
    const handleAbort = () => {
      reject(toAbortError(signal.reason))
    }

    signal.addEventListener('abort', handleAbort, { once: true })

    promise.then(
      (value) => {
        signal.removeEventListener('abort', handleAbort)
        resolve(value)
      },
      (error: unknown) => {
        signal.removeEventListener('abort', handleAbort)
        reject(error)
      },
    )
  })
}
