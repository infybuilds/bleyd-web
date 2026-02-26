import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Facebook,
  Instagram,
  MessageCircle,
  ShieldCheck,
  Trophy,
  Users,
  Youtube,
} from 'lucide-react'

import bleydTextDarkMode from '../../../assets/branding/bleyd-text-dark-mode.png'
import logoOnly from '../../../assets/branding/logo-only.png'
import { Avatar } from '../../../components/ui/avatar'
import { Badge } from '../../../components/ui/badge'
import {
  Card,
  CardContent,
  CardHeader,
  CardInset,
  CardTitle,
} from '../../../components/ui/card'
import { routePaths } from '../../../routes/route-paths'
import { cn } from '../../../utils/cn'
import {
  publicHomeRankingTeasers,
  publicHomeTournamentTeasers,
} from '../data/mockPublicHomeData'

function LinkButton({
  to,
  children,
  variant = 'default',
  size = 'md',
  className,
}: {
  to: string
  children: ReactNode
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const variantClasses = {
    default:
      'border border-bleyd-accent/70 bg-bleyd-accent text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] hover:bg-[#7bd7d3]',
    outline:
      'border border-bleyd-accent/40 bg-black/30 text-white hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10',
    ghost:
      'border border-transparent bg-transparent text-white hover:border-white/10 hover:bg-white/5',
  } as const

  const sizeClasses = {
    sm: 'h-8 rounded-md px-3 text-xs',
    md: 'h-10 rounded-lg px-4 text-sm',
    lg: 'h-12 rounded-xl px-5 text-sm tracking-wide',
  } as const

  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {children}
    </Link>
  )
}

function PublicHomeTopNav() {
  return (
    <header className="sticky top-2 z-50 rounded-md border border-bleyd-accent/25 bg-black/80 px-3 py-2.5 backdrop-blur-md">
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

        <nav aria-label="Public navigation" className="ml-auto hidden items-center gap-1.5 md:flex">
          <Link
            to={routePaths.rankings}
            className="rounded-sm border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/10 hover:bg-white/5 hover:text-white"
          >
            Rankings
          </Link>
          <Link
            to={routePaths.events}
            className="rounded-sm border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/10 hover:bg-white/5 hover:text-white"
          >
            Tournaments
          </Link>
          <LinkButton
            to={routePaths.login}
            variant="ghost"
            size="sm"
            className="rounded-sm px-3 text-[11px] uppercase tracking-[0.12em]"
          >
            Login
          </LinkButton>
          <LinkButton
            to={routePaths.signup}
            size="sm"
            className="rounded-sm px-3 text-[11px] uppercase tracking-[0.12em]"
          >
            Sign Up
          </LinkButton>
        </nav>
      </div>
    </header>
  )
}

function PublicHomeFooter() {
  const currentYear = new Date().getFullYear()
  const gameLinks = [
    'Underage Registration Policy',
    'Terms and Conditions',
    'Privacy Policy',
    'Player Rules Agreement',
  ] as const
  const teamLinks = ['About Us', 'Contact Us', 'Sponsors and Partners'] as const
  const sponsors = ['Panzer', 'Blue Wave', 'Prime Lab', 'Metro', 'Steam', 'Pocari Sweat'] as const

  return (
    <footer className="mt-4 rounded-md border border-bleyd-accent/22 bg-[#01090b] px-3 py-3.5 sm:px-4 sm:py-4">
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="flex self-stretch flex-col items-center justify-center gap-2 text-center">
          <div className="flex items-center justify-center">
            <img
              src={bleydTextDarkMode}
              alt="Bleyd"
              width={240}
              height={54}
              className="h-10 w-[178px] object-cover object-center sm:w-[194px]"
            />
          </div>

          <p className="max-w-[30rem] text-[10px] italic leading-4 text-white/58">
            Through BLEYD, you are not just participating. You are building a legacy.
          </p>

          <div className="flex items-center justify-center gap-1.5">
            {[
              { label: 'Facebook', icon: Facebook },
              { label: 'YouTube', icon: Youtube },
              { label: 'Instagram', icon: Instagram },
              { label: 'Discord', icon: MessageCircle },
              { label: 'Profile', icon: CircleUserRound },
            ].map((item) => (
              <a
                key={item.label}
                href="#"
                aria-label={item.label}
                className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full border border-white/20 bg-white/[0.02] text-white/78 transition hover:border-bleyd-accent/60 hover:text-bleyd-accent"
              >
                <item.icon className="size-2.75" aria-hidden="true" />
              </a>
            ))}
          </div>

          <p className="text-[9px] leading-3.5 text-white/42">
            Copyright {currentYear} Ambitious Mind. All rights reserved.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Game</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {[
                ...gameLinks,
              ].map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <a
                    href="#"
                    className="inline-block text-[9px] leading-[1.05] text-white/58 transition hover:text-bleyd-accent"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Team</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {teamLinks.map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <a
                    href="#"
                    className="inline-block text-[9px] leading-[1.05] text-white/58 transition hover:text-bleyd-accent"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:col-span-2">
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">Sponsors</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {sponsors.map((item) => (
                <span
                  key={item}
                  className="inline-flex h-5 items-center rounded-[2px] border border-white/12 bg-white/[0.03] px-2 text-[8px] font-semibold uppercase tracking-[0.08em] text-white/78"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

const tournamentFormatCards = [
  {
    id: 'single-elimination',
    title: 'Single Elimination',
    description: 'Direct knockout format. Lose once and you are out.',
    imagePath: '/bleyd-brackets/Single%20Elimination.png',
  },
  {
    id: 'double-elimination',
    title: 'Double Elimination',
    description: 'Winners and losers brackets with one second chance.',
    imagePath: '/bleyd-brackets/Double%20Elimination.png',
  },
  {
    id: 'swiss',
    title: 'Swiss',
    description: 'Players face others with similar records over fixed rounds.',
    imagePath: '/bleyd-brackets/Swiss.png',
  },
  {
    id: 'round-robin',
    title: 'Round Robin',
    description: 'Everyone plays everyone before final seeding is decided.',
    imagePath: '/bleyd-brackets/Round%20Robin.png',
  },
] as const

const tournamentShowcaseCards = [
  {
    id: 'showcase-1',
    title: 'Ambitious Mind League',
    organizer: 'Ambitious Mind PH',
    format: 'Double Elim',
    players: 16,
    createdLabel: 'Created 2/28/26',
    coverPath: '/bleyd-brackets/Double%20Elimination.png',
  },
  {
    id: 'showcase-2',
    title: 'In-House Tournament',
    organizer: 'Metro Bladers Club',
    format: 'Single Elim',
    players: 8,
    createdLabel: 'Created 2/28/26',
    coverPath: '/bleyd-brackets/Single%20Elimination.png',
  },
  {
    id: 'showcase-3',
    title: 'BBX Community Cup',
    organizer: 'BBX Neu',
    format: 'Swiss',
    players: 12,
    createdLabel: 'Created 2/28/26',
    coverPath: '/bleyd-brackets/Swiss.png',
  },
] as const

const howItWorksTabs = ['Tournament Ops', 'Community Play', 'Rankings & Stats'] as const

const howItWorksTabContent = {
  'Tournament Ops': [
    {
      title: 'Tournament Operations',
      description:
        'Set up single-stage or multi-stage tournaments with clean seeding, bracket progression, and role-based organizer controls.',
    },
    {
      title: 'Event Hub',
      description:
        'Group multiple brackets into one event timeline so registrations, updates, and announcements stay in one place.',
    },
  ],
  'Community Play': [
    {
      title: 'Player Onboarding',
      description:
        'Create simple registration flows and player lists so communities can join quickly and start matches with less friction.',
    },
    {
      title: 'Communication Layer',
      description:
        'Keep updates, pairings, and schedule changes visible in one shared flow for organizers, players, and spectators.',
    },
  ],
  'Rankings & Stats': [
    {
      title: 'Standings Tracking',
      description:
        'Capture match outcomes and placements to keep rankings accurate as tournaments progress across multiple events.',
    },
    {
      title: 'Performance Insights',
      description:
        'Review format usage, participation trends, and leaderboard movement to plan stronger tournament seasons.',
    },
  ],
} as const satisfies Record<
  (typeof howItWorksTabs)[number],
  ReadonlyArray<{ title: string; description: string }>
>

export function PublicHomeShell() {
  const [activeHowItWorksTab, setActiveHowItWorksTab] = useState<(typeof howItWorksTabs)[number]>(
    howItWorksTabs[0],
  )

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col px-2 py-3 sm:px-3 sm:py-4">
        <PublicHomeTopNav />

        <section className="mt-3 overflow-hidden rounded-md border border-bleyd-accent/30 bg-[#02090b]">
          <div className="relative px-4 py-6 sm:px-6 sm:py-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(100,198,194,0.17),transparent_42%),radial-gradient(circle_at_85%_15%,rgba(100,198,194,0.1),transparent_38%)]" />
            <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
              <div>
                <p className="text-sm font-semibold italic uppercase tracking-[0.02em] text-white/92">
                  Join the Masses
                </p>
                <h1 className="mt-2 max-w-md text-4xl font-semibold italic leading-[1.05] text-white sm:text-5xl">
                  Manage Your
                  <br />
                  Next Tournament
                  <br />
                  With Bleyd
                </h1>
                <p className="mt-4 max-w-xl text-sm leading-8 text-white/67 sm:text-[20px]">
                  Bleyd gives organizers and communities a fast, reliable way to launch,
                  manage, and track tournaments with bracket-first workflows.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <LinkButton
                    to={routePaths.signup}
                    size="lg"
                    className="h-11 rounded-full px-6 text-xs uppercase tracking-[0.12em]"
                  >
                    Start A Tournament
                  </LinkButton>
                  <Link
                    to={routePaths.events}
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/90 transition hover:text-white"
                  >
                    Browse Tournaments
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <CardInset className="relative overflow-hidden border-bleyd-accent/20 bg-black/40 p-4 sm:p-5">
                <div className="absolute inset-0 opacity-35 [background-image:linear-gradient(to_right,rgba(100,198,194,0.2)_1px,transparent_1px),linear-gradient(to_bottom,rgba(100,198,194,0.18)_1px,transparent_1px)] [background-size:20px_20px]" />
                <div className="relative">
                  <img
                    src={logoOnly}
                    alt=""
                    aria-hidden="true"
                    width={104}
                    height={104}
                    className="h-20 w-20 object-contain opacity-95"
                  />
                  <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent">
                    Start Battle Journey
                  </p>
                  <p className="mt-1 text-[13px] leading-6 text-white/68">
                    The public landing highlights tournament formats and competition
                    context. Full duel actions unlock after sign in.
                  </p>

                  <div className="mt-4 space-y-2">
                    {[
                      {
                        icon: ShieldCheck,
                        title: 'Organizer-first flow',
                        description: 'Manage brackets and player outcomes with consistent structure.',
                      },
                      {
                        icon: Trophy,
                        title: 'Competitive ladder',
                        description: 'Track placements, rankings, and tournament progression.',
                      },
                    ].map((item) => (
                      <CardInset key={item.title} className="border-bleyd-accent/12 bg-black/55 p-2.5">
                        <div className="flex items-start gap-2.5">
                          <item.icon className="mt-0.5 size-4 text-bleyd-accent" aria-hidden="true" />
                          <div>
                            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/88">
                              {item.title}
                            </p>
                            <p className="mt-1 text-[12px] leading-5 text-white/60">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </CardInset>
                    ))}
                  </div>
                </div>
              </CardInset>
            </div>
          </div>
        </section>

        <section className="mt-3 rounded-md border border-bleyd-accent/28 bg-[#020a0c] px-3 py-4 sm:px-4 sm:py-5">
          <div className="mb-4 flex items-center gap-2.5">
            <Badge
              tone="accent"
              className="rounded-none border-0 bg-[#d9eef1] px-2 py-1 text-[10px] font-bold tracking-[0.16em] text-[#052a2b]"
            >
              TOURNAMENT FORMATS
            </Badge>
            <span className="h-px flex-1 bg-bleyd-accent/75" />
            <span className="h-7 w-1.5 bg-bleyd-accent/85" />
          </div>

          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-white/82">
            Basic formats
          </p>

          <div className="mt-2.5 grid gap-2.5 md:grid-cols-2">
            {tournamentFormatCards.map((item) => (
              <CardInset
                key={item.id}
                className="group overflow-hidden border-bleyd-accent/22 bg-black/45 p-0 transition hover:border-bleyd-accent/55"
              >
                <div className="flex h-20 sm:h-22">
                  <div className="flex w-1/6 shrink-0 items-center justify-center border-r border-bleyd-accent/18 bg-[#031214] px-1">
                    <img
                      src={item.imagePath}
                      alt={`${item.title} bracket preview`}
                      loading="lazy"
                      width={640}
                      height={360}
                      className="h-full w-full object-contain object-left"
                    />
                  </div>
                  <div className="flex w-5/6 flex-col justify-center p-2">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/90">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-3.5 text-white/56">{item.description}</p>
                  </div>
                </div>
              </CardInset>
            ))}
          </div>

          <div className="mt-3 rounded-sm border border-bleyd-accent/25 bg-black/35 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-white/86">
              Advanced formats
            </p>
            <p className="mt-1 text-xs leading-5 text-white/56">
              Double-stage and hybrid brackets can be added as soon as tournament rule
              packs are finalized.
            </p>
            <LinkButton
              to={routePaths.events}
              variant="ghost"
              size="sm"
              className="mt-3 h-9 rounded-sm border border-white/12 px-3 text-[11px] uppercase tracking-[0.12em]"
            >
              Explore Tournaments
              <ArrowRight className="size-4" aria-hidden="true" />
            </LinkButton>
          </div>
        </section>

        <section className="mt-3 overflow-hidden rounded-md border border-bleyd-accent/28 bg-[#020a0c]">
          <div className="relative px-4 py-5 sm:px-5 sm:py-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_12%,rgba(100,198,194,0.18),transparent_40%),radial-gradient(circle_at_92%_18%,rgba(100,198,194,0.08),transparent_35%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-12 [background-image:linear-gradient(to_right,rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:54px_54px]" />
            <div className="relative grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
              <div>
                <p className="text-sm font-semibold italic uppercase tracking-[0.02em] text-white/92">
                  Community Spotlight
                </p>
                <h2 className="mt-2 max-w-md text-4xl font-semibold italic leading-[1.05] text-white sm:text-5xl">
                  Run Your
                  <br />
                  Next Tournament
                  <br />
                  With Bleyd
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-8 text-white/67 sm:text-[20px]">
                  Launch brackets quickly, keep match flow organized, and share live
                  tournament progress with your players and community.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <LinkButton
                    to={routePaths.signup}
                    size="lg"
                    className="h-11 rounded-full px-6 text-xs uppercase tracking-[0.12em]"
                  >
                    Start A Tournament
                  </LinkButton>
                  <Link
                    to={routePaths.events}
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/90 transition hover:text-white"
                  >
                    Browse Tournaments
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="min-w-0">
                <div className="mb-2.5 flex items-center gap-3 text-white/72">
                  <button
                    type="button"
                    aria-label="Previous showcase card"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/18 bg-white/[0.03] transition hover:border-white/30 hover:text-white"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next showcase card"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/18 bg-white/[0.03] transition hover:border-white/30 hover:text-white"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                  <p className="text-sm font-semibold italic text-white/86">Featured Community Brackets</p>
                </div>

                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                  {tournamentShowcaseCards.map((item) => (
                    <Card
                      key={item.id}
                      className="w-[17rem] shrink-0 overflow-hidden border-white/20 bg-[#121416] shadow-none"
                    >
                      <img
                        src={item.coverPath}
                        alt={`${item.title} cover`}
                        width={420}
                        height={210}
                        className="h-26 w-full border-b border-white/12 object-cover"
                      />
                      <CardContent className="space-y-2.5 pt-3">
                        <p className="text-sm font-semibold uppercase tracking-[0.02em] text-white/95">
                          {item.title}
                        </p>
                        <div className="space-y-1.5 text-sm text-white/80">
                          <div className="flex items-center gap-2">
                            <CircleUserRound className="size-4 text-white/55" aria-hidden="true" />
                            <span>{item.organizer}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Trophy className="size-4 text-white/55" aria-hidden="true" />
                            <span>{item.format}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Users className="size-4 text-white/55" aria-hidden="true" />
                            <span>{item.players}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <CalendarDays className="size-4 text-white/55" aria-hidden="true" />
                            <span>{item.createdLabel}</span>
                          </div>
                        </div>
                        <LinkButton
                          to={routePaths.events}
                          variant="ghost"
                          size="md"
                          className="h-10 w-full rounded-sm border border-white/16 bg-white/[0.03] text-xs uppercase tracking-[0.1em] hover:bg-white/[0.08]"
                        >
                          View Tournament
                        </LinkButton>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div className="overflow-hidden rounded-md border border-bleyd-accent/24 bg-[#02080a]">
            <div className="relative">
              <div className="pointer-events-none absolute inset-0">
                <img
                  src="/bleyd-bg-how-it-works.jpg"
                  alt=""
                  aria-hidden="true"
                  width={1920}
                  height={900}
                  className="h-full w-full object-cover opacity-24 saturate-110"
                />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(96deg,rgba(2,6,8,0.96)_0%,rgba(2,8,10,0.9)_44%,rgba(2,8,10,0.74)_62%,rgba(2,8,10,0.52)_100%)]" />
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_14%,rgba(100,198,194,0.2),transparent_34%),radial-gradient(circle_at_86%_22%,rgba(100,198,194,0.1),transparent_30%)]" />

              <div className="relative z-10 px-4 py-8 pb-12 sm:px-6 sm:py-10 sm:pb-12 lg:px-8">
                <div className="max-w-4xl">
                  <p className="text-sm font-semibold uppercase tracking-[0.16em] text-bleyd-accent/90">
                    Platform Flow
                  </p>
                  <h3 className="mt-3 text-4xl font-semibold italic text-white sm:text-5xl">
                    How Bleyd Works
                  </h3>
                  <p className="mt-4 max-w-3xl text-[16px] leading-8 text-white/70 sm:text-[18px]">
                    Build your tournament ecosystem with one consistent workflow from setup
                    to final standings, while keeping organizers and players on the same page.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-2">
                    {howItWorksTabs.map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveHowItWorksTab(tab)}
                        className={
                          activeHowItWorksTab === tab
                            ? 'inline-flex h-8 items-center rounded-sm border border-bleyd-accent/40 bg-bleyd-accent/18 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent'
                            : 'inline-flex h-8 items-center rounded-sm border border-white/12 bg-black/24 px-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/70'
                        }
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  <div className="mt-7 grid gap-5 md:grid-cols-2">
                    {howItWorksTabContent[activeHowItWorksTab].map((item) => (
                      <CardInset key={item.title} className="border-white/14 bg-black/42 p-4">
                        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/92">
                          {item.title}
                        </p>
                        <p className="mt-2 text-[14px] leading-7 text-white/68">{item.description}</p>
                      </CardInset>
                    ))}
                  </div>
                </div>
              </div>

              <a
                href="https://thetoyinsider.com/"
                target="_blank"
                rel="noreferrer noopener"
                className="absolute bottom-3 right-4 z-20 text-[10px] text-white/52 underline-offset-2 transition hover:text-white/78 hover:underline"
              >
                Background source: The Toy Insider
              </a>
            </div>
          </div>

          <div className="grid gap-3">
            <Card>
              <CardHeader className="flex items-center justify-between gap-3 border-b border-white/10">
                <CardTitle>Upcoming Events</CardTitle>
                <Link
                  to={routePaths.events}
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent className="space-y-2 pt-4">
                {publicHomeTournamentTeasers.map((item) => (
                  <Link key={item.id} to={routePaths.events}>
                    <CardInset className="border-bleyd-accent/10 transition hover:border-bleyd-accent/30">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/90">
                            {item.title}
                          </p>
                          <p className="mt-1 text-xs text-white/55">{item.city}</p>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs text-white/60">
                          <CalendarDays className="size-3.5 text-bleyd-accent" aria-hidden="true" />
                          <span>{item.dateLabel}</span>
                        </div>
                      </div>
                    </CardInset>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex items-center justify-between gap-3 border-b border-white/10">
                <CardTitle>Top Bladers Preview</CardTitle>
                <Link
                  to={routePaths.rankings}
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-bleyd-accent hover:underline"
                >
                  Rankings
                </Link>
              </CardHeader>
              <CardContent className="space-y-2 pt-4">
                {publicHomeRankingTeasers.map((item) => (
                  <Link key={item.id} to={routePaths.rankings}>
                    <CardInset className="border-bleyd-accent/10 transition hover:border-bleyd-accent/30">
                      <div className="flex items-center gap-2.5">
                        <div className="inline-flex h-7 min-w-7 items-center justify-center rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-1 text-xs font-semibold text-bleyd-accent">
                          #{item.rank}
                        </div>
                        <Avatar name={item.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-white/90">
                            {item.name}
                          </p>
                          <p className="text-xs text-white/50">{item.city}</p>
                        </div>
                        <Badge tone="accent" className="shrink-0">
                          {item.pointsLabel}
                        </Badge>
                      </div>
                    </CardInset>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>

        <PublicHomeFooter />
      </div>
    </div>
  )
}
