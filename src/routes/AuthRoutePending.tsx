import { Loader2 } from 'lucide-react'

export function AuthRoutePending() {
  return (
    <main
      className="flex min-h-screen w-full items-center justify-center px-6 py-12 text-white"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex items-center justify-center">
        <Loader2
          className="size-10 animate-spin text-bleyd-accent motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span className="sr-only">Loading session…</span>
      </div>
    </main>
  )
}
