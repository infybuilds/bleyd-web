import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight, MapPin, Search } from 'lucide-react'

import bleydTextDarkMode from '../assets/branding/bleyd-text-dark-mode.png'
import { Badge } from '../components/ui/badge'
import { MainLayout } from '../components/layouts/MainLayout'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { HomeFooter } from '../features/home/components/HomeFooter'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

type TournamentRow = {
  id: string
  title: string
  city: string
  dateLabel: string
  organizer: string
}

const locations = [
  'NCR',
  'Ilocos',
  'Quezon Province',
  'Cagayan de Oro',
  'Bataan',
  'Tarlac',
  'La Union',
  'Bulacan',
  'Pampanga',
  'Aurora',
  'Abra',
  'Davao',
]

const tournaments: TournamentRow[] = [
  { id: 'ambagan', title: 'Ambagan Tournament', city: 'Muntinlupa City', dateLabel: 'Mar 15, 2026', organizer: 'K4zuto' },
  { id: 'whimsy', title: 'Whimsy Tournament', city: 'Mandaluyong City', dateLabel: 'Mar 19, 2026', organizer: 'Darth' },
  { id: 'aspakan-4', title: 'Aspakan 4', city: 'Las Piñas City', dateLabel: 'Mar 23, 2026', organizer: 'Matt' },
  { id: 'ghx-casual', title: 'GHX Casual', city: 'San Juan City', dateLabel: 'Mar 20, 2026', organizer: 'Beng' },
  { id: 'grand-seraphim', title: 'Grand Seraphim', city: 'Quezon City', dateLabel: 'Mar 20, 2026', organizer: 'Rain' },
  { id: 'talpakan', title: 'Talpakan Tournament', city: 'Quezon City', dateLabel: 'Mar 20, 2026', organizer: 'June' },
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
          <Link
            to={routePaths.rankings}
            className="rounded-sm border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/10 hover:bg-white/5 hover:text-white"
          >
            Rankings
          </Link>
          <span className="rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
            Tournaments
          </span>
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

function TournamentCard({ item }: { item: TournamentRow }) {
  return (
    <CardInset className="border-white/8 p-3 transition hover:border-bleyd-accent/30">
      <div className="grid gap-2.5 md:grid-cols-[1.4fr_1fr_1fr_0.8fr_auto] md:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/92">
            {item.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/55 md:hidden">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
              {item.city}
            </span>
            <span>•</span>
            <span>{item.dateLabel}</span>
            <span>•</span>
            <span>{item.organizer}</span>
          </div>
        </div>
        <div className="hidden text-sm text-white/70 md:block">{item.city}</div>
        <div className="hidden text-sm text-white/70 md:block">{item.dateLabel}</div>
        <div className="hidden text-sm text-white/70 md:block">{item.organizer}</div>
        <div className="flex justify-start md:justify-end">
          <Link
            to={routePaths.tournamentDetail(item.id)}
            className="inline-flex h-8 items-center justify-center gap-1 rounded-sm border border-bleyd-accent/30 bg-black/15 px-3 text-xs font-semibold text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
          >
            Open
            <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </CardInset>
  )
}

export function EventsPage() {
  return (
    <MainLayout>
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
          <PublicHeader />

          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <div className="grid gap-3 xl:grid-cols-[16rem_minmax(0,1fr)]">
              <Card className="overflow-hidden">
                <CardHeader className="border-b border-white/8">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">Location</CardTitle>
                    <Badge tone="muted">Filter Preview</Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-3">
                  <div className="grid gap-1.5">
                    {locations.map((location, index) => (
                      <button
                        key={location}
                        type="button"
                        className={cn(
                          'flex h-9 items-center rounded-sm border px-3 text-left text-xs font-semibold uppercase tracking-[0.1em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70',
                          index === 0
                            ? 'border-bleyd-accent/35 bg-bleyd-accent/10 text-bleyd-accent'
                            : 'border-transparent bg-white/3 text-white/78 hover:border-white/10 hover:bg-white/7',
                        )}
                      >
                        {location}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <Card className="overflow-hidden">
                  <CardHeader className="border-b border-white/8">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CalendarDays className="size-4 text-bleyd-accent" aria-hidden="true" />
                          <CardTitle className="text-sm sm:text-base">Tournaments</CardTitle>
                          <Badge tone="accent">Public</Badge>
                        </div>
                        <p className="text-xs text-white/55">
                          Public list preview with mock data. Full API integration can replace this view later.
                        </p>
                      </div>
                      <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-64">
                        <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                        <input
                          type="search"
                          placeholder="Search tournament..."
                          className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                        />
                      </label>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 pt-3">
                    <div className="hidden grid-cols-[1.4fr_1fr_1fr_0.8fr_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
                      <span>Title</span>
                      <span>City</span>
                      <span>Date</span>
                      <span>Organizer</span>
                      <span className="text-right">Action</span>
                    </div>
                    {tournaments.map((item) => (
                      <TournamentCard key={item.id} item={item} />
                    ))}
                  </CardContent>
                </Card>

                <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
                  <Card>
                    <CardHeader className="border-b border-white/8">
                      <CardTitle className="text-sm">Your Tournaments</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-3">
                      <CardInset className="border-white/10">
                        <p className="text-xs leading-5 text-white/65">
                          Login to view organizer/player tournament activity and registrations.
                        </p>
                        <Link
                          to={routePaths.login}
                          className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/40 bg-black/30 text-xs font-semibold uppercase tracking-[0.12em] text-white transition hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Login
                        </Link>
                      </CardInset>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="border-b border-white/8">
                      <CardTitle className="text-sm">Create a Tournament</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-3">
                      <CardInset className="border-white/10">
                        <p className="text-xs leading-5 text-white/65">
                          Organizer tools unlock after account setup and role approval.
                        </p>
                        <Link
                          to={routePaths.signup}
                          className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent text-xs font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          Create account
                        </Link>
                      </CardInset>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          </section>
        </div>

        <HomeFooter />
      </div>
    </MainLayout>
  )
}

export default EventsPage
