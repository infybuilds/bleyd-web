import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ChevronDown, Search, Trophy } from 'lucide-react'

import logoOnly from '../assets/branding/logo-only.png'
import { LocationFilter, type LocationFilterValue } from '../components/filters/LocationFilter'
import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { MainLayout } from '../components/layouts/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu'
import { BladerProfileModal, type BladerProfileData } from '../components/rankings/BladerProfileModal'
import {
  fetchRankingBoardScores,
  resolveRankingBoard,
  type RankingScoreResource,
} from '../features/rankings/services/rankingReadService'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

type RankingRow = {
  id: string
  rank: number
  name: string
  city: string
  province: string
  subtitle: string
  points: string
  /** Raw numeric points value for modal display. */
  rawPoints: string
  wins: number
  losses: number
  rankPosition: number | null
}

type RankingSortMode = 'official_rank' | 'city' | 'province'

const MAX_RANKING_PLAYERS = 100
const rankingSortLabels: Record<RankingSortMode, string> = {
  official_rank: 'Official rank',
  city: 'City A-Z',
  province: 'Province A-Z',
}
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }

  return pathname
}

function isRouteActive(pathname: string, routePath: string) {
  const normalizedPathname = normalizePath(pathname)
  const normalizedRoutePath = normalizePath(routePath)

  return (
    normalizedPathname === normalizedRoutePath ||
    normalizedPathname.startsWith(`${normalizedRoutePath}/`)
  )
}

function toRankingRow(item: RankingScoreResource, fallbackRank: number): RankingRow {
  // Use presentation rank to avoid stale/duplicate DB rank positions
  // when mixed with newly included zero-match players.
  const rank = fallbackRank
  const pointsValue =
    typeof item.points === 'number' ? item.points.toString() : (item.points ?? '0')
  const user = item.user
  const name = user?.blader_name?.trim() || 'Unknown Blader'
  const city = user?.city?.trim() ?? ''
  const province = user?.province?.trim() ?? ''
  const subtitle =
    city && province
      ? `${city}, ${province}`
      : city || province || 'Location not set'

  return {
    id: String(item.id),
    rank,
    name,
    city,
    province,
    subtitle,
    points: `${pointsValue} PTS`,
    rawPoints: pointsValue,
    wins: item.wins ?? 0,
    losses: item.losses ?? 0,
    rankPosition: item.rank_position ?? null,
  }
}

function rowToProfile(row: RankingRow): BladerProfileData {
  return {
    blader_name: row.name,
    city: row.city,
    province: row.province,
    points: row.rawPoints,
    wins: row.wins,
    losses: row.losses,
    rankPosition: row.rankPosition,
  }
}

function compareLocationValue(left: string, right: string) {
  if (!left && !right) {
    return 0
  }

  if (!left) {
    return 1
  }

  if (!right) {
    return -1
  }

  return collator.compare(left, right)
}

function RankingRowCard({
  row,
  onClick,
}: {
  row: RankingRow
  onClick: () => void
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
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'grid w-full gap-2.5 rounded-sm border px-3 py-2.5 text-left transition',
        'hover:border-bleyd-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/50',
        toneClass,
        'grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center',
      )}
    >
      <div className="inline-flex h-8 min-w-8 items-center justify-center rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-1.5 text-xs font-semibold text-bleyd-accent">
        {row.rank}.
      </div>
      <img src={logoOnly} alt="Bleyd" className="size-8 shrink-0 rounded-sm object-contain" />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold uppercase tracking-[0.12em] text-white/92">
          {row.name}
        </p>
        <p className="truncate text-xs text-white/50">{row.subtitle}</p>
      </div>
      <div className="text-right">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/90">
          {row.points}
        </p>
      </div>
    </button>
  )
}

export function RankingsPage() {
  const location = useLocation()
  const isRankingsRouteActive =
    isRouteActive(location.pathname, routePaths.rankings) ||
    isRouteActive(location.pathname, routePaths.ranking)
  const [rows, setRows] = useState<RankingRow[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [totalPlayers, setTotalPlayers] = useState<number | null>(null)
  const [boardAvailable, setBoardAvailable] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [sortMode, setSortMode] = useState<RankingSortMode>('official_rank')
  const [locationFilter, setLocationFilter] = useState<LocationFilterValue>({ regionId: null, provinceId: null, cityId: null })
  const [selectedProfile, setSelectedProfile] = useState<BladerProfileData | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  useEffect(() => {
    if (!isRankingsRouteActive) {
      setIsLoading(false)
      return
    }

    const controller = new AbortController()

    void (async () => {
      setIsLoading(true)
      setErrorMessage(null)

      try {
        const selectedBoard = await resolveRankingBoard({
          rulesetCode: 'duel_ranking',
          signal: controller.signal,
        })

        if (!selectedBoard) {
          setBoardAvailable(false)
          setRows([])
          setTotalPlayers(null)
          return
        }

        setBoardAvailable(true)

        const { scores, totalPlayers: total } = await fetchRankingBoardScores({
          boardId: selectedBoard.id,
          sortBy: 'points',
          sortDir: 'desc',
          includeUnranked: true,
          perPage: MAX_RANKING_PLAYERS,
          regionId: locationFilter.regionId,
          provinceId: locationFilter.provinceId,
          cityId: locationFilter.cityId,
          signal: controller.signal,
        })

        setTotalPlayers(total)
        setRows(
          scores.slice(0, MAX_RANKING_PLAYERS).map((item, index) => (
            toRankingRow(item, index + 1)
          )),
        )
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (error instanceof Error) {
          setErrorMessage(error.message)
        } else {
          setErrorMessage('Unable to load duel rankings.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    })()

    return () => {
      controller.abort()
    }
  }, [
    isRankingsRouteActive,
    reloadKey,
    locationFilter.regionId,
    locationFilter.provinceId,
    locationFilter.cityId,
  ])

  const visibleRows = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    const filtered = !normalizedQuery
      ? rows
      : rows.filter((row) => (
          row.name.toLowerCase().includes(normalizedQuery) ||
          row.city.toLowerCase().includes(normalizedQuery) ||
          row.province.toLowerCase().includes(normalizedQuery)
        ))

    if (sortMode === 'official_rank') {
      return filtered
    }

    return [...filtered].sort((left, right) => {
      if (sortMode === 'city') {
        return (
          compareLocationValue(left.city, right.city) ||
          compareLocationValue(left.province, right.province) ||
          collator.compare(left.name, right.name) ||
          left.rank - right.rank
        )
      }

      if (sortMode === 'province') {
        return (
          compareLocationValue(left.province, right.province) ||
          compareLocationValue(left.city, right.city) ||
          collator.compare(left.name, right.name) ||
          left.rank - right.rank
        )
      }

      return left.rank - right.rank
    })
  }, [rows, searchQuery, sortMode])

  function handleRowClick(row: RankingRow) {
    setSelectedProfile(rowToProfile(row))
    setIsModalOpen(true)
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell>
        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-white/8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Trophy className="size-4 text-bleyd-accent" aria-hidden="true" />
                      <CardTitle className="text-sm sm:text-base">Ranking</CardTitle>
                      <Badge tone="accent">Duel</Badge>
                    </div>
                    <p className="text-xs text-white/55">
                      Blader standings from completed duel results.
                    </p>
                    {totalPlayers !== null ? (
                      <p className="text-xs font-semibold text-bleyd-accent/85">
                        {totalPlayers.toLocaleString()}{' '}
                        {totalPlayers === 1 ? 'player' : 'players'} on Bleyd
                        {totalPlayers > MAX_RANKING_PLAYERS
                          ? ` · showing top ${MAX_RANKING_PLAYERS}`
                          : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex h-9 items-center justify-center gap-1 rounded-sm border border-white/10 bg-black/20 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                        >
                          {rankingSortLabels[sortMode]}
                          <ChevronDown className="size-3.5 text-bleyd-accent/80" aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="border-white/12 bg-[#0e1117] text-white"
                      >
                        <DropdownMenuRadioGroup value={sortMode} onValueChange={(value) => {
                          setSortMode(value as RankingSortMode)
                        }}>
                          <DropdownMenuRadioItem value="official_rank">
                            Official rank
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="city">
                            City A-Z
                          </DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="province">
                            Province A-Z
                          </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-64">
                      <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                      <input
                        type="search"
                        name="rankings-search"
                        autoComplete="off"
                        aria-label="Search rankings by blader or location"
                        placeholder="Search blader or location…"
                        value={searchQuery}
                        onChange={(event) => {
                          setSearchQuery(event.target.value)
                        }}
                        className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 pt-3">
                <LocationFilter
                  value={locationFilter}
                  onChange={setLocationFilter}
                  className="border-b border-white/8 pb-2"
                />
                {isLoading ? (
                  <div className="rounded-sm border border-white/8 bg-black/15 p-2" aria-label="Loading rankings">
                    <div className="max-h-[65vh] min-h-[360px] overflow-y-auto pr-1">
                      <div className="space-y-2">
                        {Array.from({ length: 8 }, (_, index) => (
                          <div
                            key={index}
                            className="h-[58px] animate-pulse rounded-sm border border-white/10 bg-white/5"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {!isLoading && errorMessage ? (
                  <div className="rounded-sm border border-[#f2b36f]/40 bg-[#f2b36f]/8 px-3 py-4">
                    <p className="text-xs text-[#f2b36f]">{errorMessage}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setReloadKey((current) => current + 1)
                      }}
                      className="mt-3 border-[#f2b36f]/50 text-[#f2b36f] hover:bg-[#f2b36f]/20"
                    >
                      Retry
                    </Button>
                  </div>
                ) : null}

                {!isLoading && !errorMessage && rows.length === 0 ? (
                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-6 text-center text-sm text-white/65">
                    {boardAvailable
                      ? 'No bladers have entered the duel rankings yet. Finish a duel to claim the first spot.'
                      : 'Duel rankings are not available right now. Please check back soon.'}
                  </div>
                ) : null}

                {!isLoading && !errorMessage && rows.length > 0 && visibleRows.length === 0 ? (
                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
                    No bladers found for "{searchQuery}".
                  </div>
                ) : null}

                {!isLoading && !errorMessage && visibleRows.length > 0 ? (
                  <div className="rounded-sm border border-white/8 bg-black/15 p-2">
                    <div className="max-h-[65vh] min-h-[360px] overflow-y-auto pr-1">
                      <div className="space-y-2">
                        {visibleRows.map((row) => (
                          <RankingRowCard
                            key={row.id}
                            row={row}
                            onClick={() => { handleRowClick(row) }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
        </section>
      </AuthenticatedPageShell>

      <BladerProfileModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        profile={selectedProfile}
      />
    </MainLayout>
  )
}

export default RankingsPage
