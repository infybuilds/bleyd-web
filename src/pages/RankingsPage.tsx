import { Link } from 'react-router-dom'
import { Search, Trophy } from 'lucide-react'

import bleydTextDarkMode from '../assets/branding/bleyd-text-dark-mode.png'
import { Avatar } from '../components/ui/avatar'
import { Badge } from '../components/ui/badge'
import { MainLayout } from '../components/layouts/MainLayout'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { HomeFooter } from '../features/home/components/HomeFooter'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

type RankingRow = {
  id: string
  rank: number
  name: string
  city: string
  points: string
}

const globalRankingRows: RankingRow[] = [
  { id: 'blengbong', rank: 1, name: 'Blengbong', city: 'Angeles City', points: '1,435 PTS' },
  { id: 'joper', rank: 2, name: 'Joper', city: 'Angeles City', points: '1,235 PTS' },
  { id: 'doge', rank: 3, name: 'Doge', city: 'Angeles City', points: '1,125 PTS' },
  { id: 'rob', rank: 4, name: 'Rob', city: 'Angeles City', points: '935 PTS' },
  { id: 'dreams', rank: 5, name: 'Dreams', city: 'Makati City', points: '935 PTS' },
  { id: 'pjat', rank: 6, name: 'Pjat', city: 'Pasig City', points: '935 PTS' },
  { id: 'rbits', rank: 7, name: 'Rbits', city: 'Angeles City', points: '935 PTS' },
]

const eventRankingRows: RankingRow[] = [
  { id: 'evt-blengbong', rank: 1, name: 'Blengbong', city: 'Angeles City', points: '1,435 PTS' },
  { id: 'evt-joper', rank: 2, name: 'Joper', city: 'Angeles City', points: '1,235 PTS' },
  { id: 'evt-doge', rank: 3, name: 'Doge', city: 'Angeles City', points: '1,125 PTS' },
  { id: 'evt-rob', rank: 4, name: 'Rob', city: 'Angeles City', points: '935 PTS' },
  { id: 'evt-dreams', rank: 5, name: 'Dreams', city: 'Makati City', points: '935 PTS' },
]

function PublicHeader() {
  return (
    <header className="rounded-md border border-bleyd-accent/25 bg-black/80 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Link to={routePaths.home} className="shrink-0">
          <img
            src={bleydTextDarkMode}
            alt="Bleyd"
            width={230}
            height={52}
            className="h-11 w-[180px] object-cover object-center sm:w-[230px]"
          />
        </Link>

        <nav aria-label="Public navigation" className="ml-auto flex items-center gap-1.5">
          <Link
            to={routePaths.home}
            className="hidden rounded-sm border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/10 hover:bg-white/5 hover:text-white sm:inline-flex"
          >
            Home
          </Link>
          <span className="rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
            Rankings
          </span>
          <Link
            to={routePaths.events}
            className="rounded-sm border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/10 hover:bg-white/5 hover:text-white"
          >
            Tournaments
          </Link>
          <Link
            to={routePaths.login}
            className="hidden h-8 items-center justify-center rounded-sm border border-white/15 bg-white/5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/85 transition hover:bg-white/10 sm:inline-flex"
          >
            Login
          </Link>
        </nav>
      </div>
    </header>
  )
}

function RankingRowCard({
  row,
  compact = false,
}: {
  row: RankingRow
  compact?: boolean
}) {
  const toneClass =
    row.rank === 1
      ? 'border-[#d2b84e]/35 bg-[#5a4f17]/25'
      : row.rank === 2
        ? 'border-white/20 bg-white/8'
        : row.rank === 3
          ? 'border-[#c58a52]/30 bg-[#4f3523]/22'
          : 'border-white/8 bg-black/15'

  return (
    <div
      className={cn(
        'grid gap-2.5 rounded-sm border px-3 py-2.5 transition hover:border-bleyd-accent/35',
        toneClass,
        compact
          ? 'grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center'
          : 'md:grid-cols-[auto_auto_minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center',
      )}
    >
      <div className="inline-flex h-8 min-w-8 items-center justify-center rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-1.5 text-xs font-semibold text-bleyd-accent">
        {row.rank}.
      </div>
      <Avatar name={row.name} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-white/92">
          {row.name}
        </p>
        <p className="text-xs text-white/50 md:hidden">{row.city}</p>
      </div>
      {!compact ? (
        <p className="hidden text-sm text-white/72 md:block">{row.city}</p>
      ) : null}
      <div className="text-right">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/90">
          {row.points}
        </p>
      </div>
    </div>
  )
}

export function RankingsPage() {
  return (
    <MainLayout>
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
          <PublicHeader />

          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <div className="grid gap-3 xl:grid-cols-[minmax(0,1.85fr)_minmax(320px,0.95fr)]">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-white/8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Trophy className="size-4 text-bleyd-accent" aria-hidden="true" />
                        <CardTitle className="text-sm sm:text-base">Ranking</CardTitle>
                        <Badge tone="muted">Public Preview</Badge>
                      </div>
                      <p className="text-xs text-white/55">
                        Public standings preview with mock data while full API screen is in progress.
                      </p>
                    </div>
                    <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-60">
                      <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Search blader name..."
                        className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                      />
                    </label>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-3">
                  <div className="hidden grid-cols-[auto_auto_minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
                    <span>Rank</span>
                    <span />
                    <span>Blader Name</span>
                    <span>Origin</span>
                    <span className="text-right">Points</span>
                  </div>
                  {globalRankingRows.map((row) => (
                    <RankingRowCard key={row.id} row={row} />
                  ))}
                </CardContent>
              </Card>

              <div className="space-y-3">
                <Card className="overflow-hidden">
                  <CardHeader className="border-b border-white/8">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm">Event Ranking</CardTitle>
                      <Badge tone="accent">Featured</Badge>
                    </div>
                    <p className="mt-1 text-xs text-white/55">
                      Compact event leaderboard preview (mock content).
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-3">
                    {eventRankingRows.map((row) => (
                      <RankingRowCard key={row.id} row={row} compact />
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="border-b border-white/8">
                    <CardTitle className="text-sm">Unlock Dashboard Features</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-3">
                    <CardInset className="space-y-3 border-bleyd-accent/15">
                      <p className="text-xs leading-5 text-white/70">
                        Login to access personalized notifications, Duel quick-start, and
                        dashboard modules with live updates.
                      </p>
                      <div className="flex flex-col gap-2">
                        <Link
                          to={routePaths.login}
                          className="inline-flex h-10 items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent px-4 text-sm font-medium text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Login
                        </Link>
                        <Link
                          to={routePaths.signup}
                          className="inline-flex h-10 items-center justify-center rounded-sm border border-bleyd-accent/40 bg-black/30 px-4 text-sm text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Create account
                        </Link>
                      </div>
                    </CardInset>
                  </CardContent>
                </Card>
              </div>
            </div>
          </section>
        </div>

        <HomeFooter />
      </div>
    </MainLayout>
  )
}

export default RankingsPage
