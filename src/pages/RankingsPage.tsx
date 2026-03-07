import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Search, Trophy } from 'lucide-react'

import { Avatar } from '../components/ui/avatar'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { FeatureInProgressBadge } from '../components/ui/feature-in-progress-badge'
import { MainLayout } from '../components/layouts/MainLayout'
import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { routePaths } from '../routes/route-paths'
import { apiRequest } from '../services/http/client'
import { resolveApiAssetUrl } from '../utils/asset-url'
import { cn } from '../utils/cn'

type DataEnvelope<T> = {
  data: T
}

type RankingBoardResource = {
  id: number | string
  is_active?: boolean | null
  ruleset?: {
    code?: string | null
    name?: string | null
  } | null
}

type RankingScoreResource = {
  id: number | string
  rank_position?: number | null
  points?: string | number | null
  wins?: number | null
  losses?: number | null
  draws?: number | null
  matches_played?: number | null
  user?: {
    name?: string | null
    username?: string | null
    city?: string | null
    province?: string | null
    profile_image_url?: string | null
  } | null
}

type RankingRow = {
  id: string
  rank: number
  name: string
  subtitle: string
  points: string
  imageUrl?: string | null
}

const MAX_RANKING_PLAYERS = 100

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

function selectRankingBoard(boards: RankingBoardResource[]) {
  return (
    boards.find((board) => board.ruleset?.code === 'duel_ranking' && board.is_active !== false) ??
    boards.find((board) => board.ruleset?.code === 'duel_ranking') ??
    null
  )
}

function toRankingRow(item: RankingScoreResource, fallbackRank: number): RankingRow {
  // Use presentation rank to avoid stale/duplicate DB rank positions
  // when mixed with newly included zero-match players.
  const rank = fallbackRank
  const pointsValue =
    typeof item.points === 'number' ? item.points.toString() : (item.points ?? '0')
  const user = item.user
  const name = user?.name ?? user?.username ?? 'Unknown Blader'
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
    subtitle,
    points: `${pointsValue} PTS`,
    imageUrl: resolveApiAssetUrl(user?.profile_image_url ?? null),
  }
}

function RankingRowCard({ row }: { row: RankingRow }) {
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
        'grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center',
      )}
    >
      <div className="inline-flex h-8 min-w-8 items-center justify-center rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/8 px-1.5 text-xs font-semibold text-bleyd-accent">
        {row.rank}.
      </div>
      <Avatar name={row.name} imageUrl={row.imageUrl} size="sm" />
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
    </div>
  )
}

export function RankingsPage() {
  const location = useLocation()
  const isRankingsRouteActive =
    isRouteActive(location.pathname, routePaths.rankings) ||
    isRouteActive(location.pathname, routePaths.ranking)
  const [rows, setRows] = useState<RankingRow[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [rulesetName, setRulesetName] = useState('Duel Ranking')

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
        const boardsResponse = await apiRequest<DataEnvelope<RankingBoardResource[]>>(
          '/rankings/boards?per_page=100',
          { signal: controller.signal },
        )
        const selectedBoard = selectRankingBoard(boardsResponse.data ?? [])

        if (!selectedBoard) {
          setRulesetName('Duel Ranking')
          setRows([])
          return
        }

        setRulesetName(selectedBoard.ruleset?.name?.trim() || 'Duel Ranking')

        const scoresResponse = await apiRequest<DataEnvelope<RankingScoreResource[]>>(
          `/rankings/boards/${selectedBoard.id}/scores?sort_by=points&sort_dir=desc&include_unranked=1&per_page=${MAX_RANKING_PLAYERS}`,
          { signal: controller.signal },
        )

        setRows(
          (scoresResponse.data ?? []).slice(0, MAX_RANKING_PLAYERS).map((item, index) => (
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
  }, [isRankingsRouteActive, reloadKey])

  const filteredRows = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    if (!normalizedQuery) {
      return rows
    }

    return rows.filter((row) => row.name.toLowerCase().includes(normalizedQuery))
  }, [rows, searchQuery])

  return (
    <MainLayout>
      <div className="flex min-h-screen flex-col">
        <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
          <SiteNavbar />

          <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
            <Card className="overflow-hidden">
              <CardHeader className="border-b border-white/8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Trophy className="size-4 text-bleyd-accent" aria-hidden="true" />
                      <CardTitle className="text-sm sm:text-base">Event Ranking</CardTitle>
                      <Badge tone="accent">Duel</Badge>
                    </div>
                    <p className="text-xs text-white/55">
                      Player standings from completed duel results.
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                      Ruleset: {rulesetName}
                    </p>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                      Top {MAX_RANKING_PLAYERS} players
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                    <FeatureInProgressBadge label="In Progress" />
                    <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-64">
                      <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Search blader name..."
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
                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
                    No duel ranking entries available.
                  </div>
                ) : null}

                {!isLoading && !errorMessage && rows.length > 0 && filteredRows.length === 0 ? (
                  <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
                    No players found for "{searchQuery}".
                  </div>
                ) : null}

                {!isLoading && !errorMessage && filteredRows.length > 0 ? (
                  <div className="rounded-sm border border-white/8 bg-black/15 p-2">
                    <div className="max-h-[65vh] min-h-[360px] overflow-y-auto pr-1">
                      <div className="space-y-2">
                        {filteredRows.map((row) => (
                          <RankingRowCard key={row.id} row={row} />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </section>
        </div>

      </div>
    </MainLayout>
  )
}

export default RankingsPage
