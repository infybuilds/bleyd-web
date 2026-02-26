import { Link, useParams } from 'react-router-dom'

import { MainLayout } from '../components/layouts/MainLayout'
import { routePaths } from '../routes/route-paths'

export function TournamentDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>()

  return (
    <MainLayout>
      <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-4 py-10">
        <section className="w-full rounded-2xl border border-bleyd-accent/35 bg-black/55 p-6 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.08)]">
          <h1 className="font-display text-2xl uppercase tracking-[0.16em]">
            Tournament Detail
          </h1>
          <p className="mt-3 text-sm text-white/75">
            Placeholder route for homepage `Open` action. Requested tournament:
          </p>
          <p className="mt-2 rounded-lg border border-bleyd-accent/20 bg-bleyd-accent/5 px-3 py-2 font-mono text-sm text-bleyd-accent">
            {idOrSlug ?? 'unknown'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to={routePaths.home}
              className="inline-flex h-10 items-center rounded-lg border border-bleyd-accent/45 bg-bleyd-accent/10 px-4 text-sm text-bleyd-accent hover:bg-bleyd-accent/15"
            >
              Back to Home
            </Link>
            <span className="inline-flex h-10 items-center rounded-lg border border-white/10 bg-white/5 px-4 text-xs uppercase tracking-[0.12em] text-white/70">
              Detail Page In Progress
            </span>
          </div>
        </section>
      </main>
    </MainLayout>
  )
}

export default TournamentDetailPage
