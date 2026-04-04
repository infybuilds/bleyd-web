import { useState, useMemo, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, Shuffle, Trophy, ChevronDown, ChevronUp } from 'lucide-react'

import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { SiteFooter } from '../components/layouts/SiteFooter'
import { Badge } from '../components/ui/badge'
import { CardInset } from '../components/ui/card'
import { routePaths } from '../routes/route-paths'
import { cn } from '../utils/cn'

// ─── Constants ────────────────────────────────────────────────────────────────

const SWISS_MIN_PLAYERS = 5

// ─── Types ────────────────────────────────────────────────────────────────────

type Format = 'single_elimination' | 'double_elimination' | 'round_robin' | 'swiss'

interface Match {
  id: string
  p1: string
  p2: string
  isBye?: boolean
}

// ─── Elimination bracket generation ──────────────────────────────────────────

function nextPow2(n: number) {
  let p = 2
  while (p < n) p *= 2
  return p
}

// Port of API's buildBracketSeedOrder — seed 1 vs N, seed 2 vs N-1,
// keeping top seeds apart until late rounds.
function buildBracketSeedOrder(bracketSize: number): number[] {
  if (bracketSize === 1) return [1]
  const prev = buildBracketSeedOrder(Math.floor(bracketSize / 2))
  const order: number[] = []
  for (const seed of prev) {
    order.push(seed)
    order.push(bracketSize + 1 - seed)
  }
  return order
}

function buildBaseRounds(players: string[]): Match[][] {
  const n = Math.max(players.length, 2)
  const size = nextPow2(n)
  const seedOrder = buildBracketSeedOrder(size)
  const slots: (string | null)[] = seedOrder.map((seed) => players[seed - 1] ?? null)

  const rounds: Match[][] = []
  const r1: Match[] = []
  for (let i = 0; i < size; i += 2) {
    const p1 = slots[i] ?? 'BYE'
    const p2 = slots[i + 1] ?? 'BYE'
    const normalP1 = p1 !== 'BYE' ? p1 : p2
    const normalP2 = p1 !== 'BYE' ? p2 : 'BYE'
    r1.push({ id: `r0-${i}`, p1: normalP1, p2: normalP2, isBye: normalP2 === 'BYE' })
  }
  rounds.push(r1)

  let count = size / 4
  let r = 1
  while (count >= 1) {
    const round: Match[] = []
    for (let i = 0; i < count; i++) round.push({ id: `r${r}-${i}`, p1: 'TBD', p2: 'TBD' })
    rounds.push(round)
    count /= 2
    r++
  }
  return rounds
}

function getRoundLabel(ri: number, total: number) {
  if (ri === total - 1) return 'Final'
  if (ri === total - 2 && total > 2) return 'Semifinals'
  if (ri === total - 3 && total > 3) return 'Quarterfinals'
  return `Round ${ri + 1}`
}

// ─── Round Robin ──────────────────────────────────────────────────────────────

function generateRoundRobin(players: string[]) {
  const n = Math.max(players.length, 2)
  const list = n % 2 === 0 ? [...players] : [...players, 'BYE']
  const m = list.length
  const rounds: Match[][] = []

  for (let r = 0; r < m - 1; r++) {
    const round: Match[] = []
    for (let i = 0; i < m / 2; i++) {
      const p1 = list[i]
      const p2 = list[m - 1 - i]
      if (p1 !== 'BYE' && p2 !== 'BYE') round.push({ id: `rr${r}-${i}`, p1, p2 })
    }
    rounds.push(round)
    const last = list.pop()!
    list.splice(1, 0, last)
  }
  return { rounds }
}

// ─── Swiss ────────────────────────────────────────────────────────────────────

// Port of API's buildNonRematchPairs — backtracking to avoid rematches
function buildNonRematchPairs(players: string[], blocked: Set<string>): [string, string][] | null {
  if (players.length === 0) return []
  const [first, ...rest] = players
  for (let idx = 0; idx < rest.length; idx++) {
    const candidate = rest[idx]
    const key = first < candidate ? `${first}:${candidate}` : `${candidate}:${first}`
    if (blocked.has(key)) continue
    const remaining = rest.filter((_, i) => i !== idx)
    const tail = buildNonRematchPairs(remaining, blocked)
    if (tail !== null) return [[first, candidate], ...tail]
  }
  return null
}

function generateSwiss(players: string[], roundCount: number) {
  const n = Math.max(players.length, 2)
  const rounds: Match[][] = []
  const historicalPairs = new Set<string>()
  const hadBye = new Set<string>()

  // Round 1: sequential seeding (same as API)
  const padded = n % 2 === 0 ? [...players] : [...players, 'BYE']
  const r1: Match[] = []
  for (let i = 0; i < padded.length; i += 2) {
    const p1 = padded[i]
    const p2 = padded[i + 1] ?? 'BYE'
    if (p2 === 'BYE') hadBye.add(p1)
    else historicalPairs.add(p1 < p2 ? `${p1}:${p2}` : `${p2}:${p1}`)
    r1.push({ id: `s0-${i}`, p1, p2, isBye: p2 === 'BYE' })
  }
  rounds.push(r1)

  // Subsequent rounds: TBD — real pairings depend on results (run on Bleyd)
  for (let r = 1; r < roundCount; r++) {
    const round: Match[] = []
    const matchCount = Math.floor(n / 2)
    for (let i = 0; i < matchCount; i++) {
      round.push({ id: `s${r}-${i}`, p1: 'TBD', p2: 'TBD' })
    }
    if (n % 2 === 1) round.push({ id: `s${r}-bye`, p1: 'TBD', p2: 'BYE', isBye: true })
    rounds.push(round)
  }

  return { rounds }
}

// ─── Visual components ────────────────────────────────────────────────────────

const MATCH_H = 56
const BASE_GAP = 8

function getRoundGap(ri: number) {
  return (MATCH_H + BASE_GAP) * Math.pow(2, ri) - MATCH_H
}

function getRoundTopPad(ri: number) {
  return ((MATCH_H + BASE_GAP) * Math.pow(2, ri) - (MATCH_H + BASE_GAP)) / 2
}

function MatchBox({ match }: { match: Match }) {
  const isP1Placeholder = match.p1 === 'TBD' || match.p1 === 'BYE'
  const isP2Placeholder = match.p2 === 'TBD' || match.p2 === 'BYE'

  return (
    <div
      className={cn(
        'w-44 shrink-0 overflow-hidden rounded-sm border',
        match.isBye ? 'border-white/8 bg-black/15' : 'border-bleyd-accent/22 bg-black/50',
      )}
      style={{ height: MATCH_H }}
    >
      <div
        className={cn(
          'flex items-center border-b border-bleyd-accent/12 px-2 text-[11px] font-medium',
          isP1Placeholder ? 'italic text-white/25' : 'text-white/88',
        )}
        style={{ height: MATCH_H / 2 }}
      >
        <span className="truncate">{match.p1}</span>
      </div>
      <div
        className={cn(
          'flex items-center px-2 text-[11px] font-medium',
          isP2Placeholder ? 'italic text-white/25' : 'text-white/88',
          match.isBye && 'line-through text-white/15',
        )}
        style={{ height: MATCH_H / 2 }}
      >
        <span className="truncate">{match.p2}</span>
      </div>
    </div>
  )
}

function RoundColumn({
  matches, label, roundIndex, showConnectors,
}: {
  matches: Match[]
  label: string
  roundIndex: number
  showConnectors?: boolean
}) {
  const gap = getRoundGap(roundIndex)
  const topPad = getRoundTopPad(roundIndex)

  return (
    <div className="flex shrink-0 flex-col items-start">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/70">{label}</p>
      <div className="flex flex-col" style={{ gap, paddingTop: topPad }}>
        {matches.map((match) => (
          <div key={match.id} className="flex items-center">
            <MatchBox match={match} />
            {showConnectors && <div className="h-px w-5 bg-bleyd-accent/18" />}
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Format config ────────────────────────────────────────────────────────────

const FORMATS: { key: Format; label: string; description: string; image: string }[] = [
  { key: 'single_elimination', label: 'Single Elimination', description: "Lose once and you're out.", image: '/bleyd-brackets/Single%20Elimination.png' },
  { key: 'double_elimination', label: 'Double Elimination', description: 'Winners + Losers bracket.', image: '/bleyd-brackets/Double%20Elimination.png' },
  { key: 'round_robin', label: 'Round Robin', description: 'Everyone faces everyone.', image: '/bleyd-brackets/Round%20Robin.png' },
  { key: 'swiss', label: 'Swiss', description: `Min ${SWISS_MIN_PLAYERS} players. Pairings by record.`, image: '/bleyd-brackets/Swiss.png' },
]

const SAMPLE_NAMES = [
  'Ryuga', 'Gingka', 'Kyoya', 'Masamune', 'Tsubasa', 'Yu', 'Kenta', 'Benkei',
  'Chris', 'Johannes', 'Dynamis', 'Aguma', 'Dunamis', 'Zeo', 'Toby', 'Tithi',
]

// ─── Main page ────────────────────────────────────────────────────────────────

export function BracketGeneratorPage() {
  const [format, setFormat] = useState<Format>('single_elimination')
  const [players, setPlayers] = useState<string[]>(['', '', '', ''])
  const [swissRoundCount, setSwissRoundCount] = useState<number | null>(null)

  const effectivePlayers = useMemo(
    () => players.map((p, i) => p.trim() || `Player ${i + 1}`),
    [players],
  )

  const swissInvalid = format === 'swiss' && players.length < SWISS_MIN_PLAYERS
  const swissMinRounds = useMemo(
    () => Math.max(1, Math.ceil(Math.log2(Math.max(players.length, 2)))),
    [players.length],
  )
  const swissMaxRounds = swissMinRounds + 5
  const effectiveSwissRounds = swissRoundCount ?? swissMinRounds

  useEffect(() => { setSwissRoundCount(null) }, [players.length])

  function changeFormat(f: Format) { setFormat(f) }
  function addPlayer() { if (players.length < 32) setPlayers((p) => [...p, '']) }
  function removePlayer(i: number) { if (players.length <= 2) return; setPlayers((p) => p.filter((_, idx) => idx !== i)) }
  function updatePlayer(i: number, v: string) { setPlayers((p) => p.map((x, idx) => (idx === i ? v : x))) }
  function fillSampleNames() { setPlayers(SAMPLE_NAMES.slice(0, players.length)) }
  function clearNames() { setPlayers(players.map(() => '')) }

  // ── Bracket data ──
  const baseRounds = useMemo(() => buildBaseRounds(effectivePlayers), [effectivePlayers])

  const rrData = useMemo(
    () => (format === 'round_robin' ? generateRoundRobin(effectivePlayers) : null),
    [format, effectivePlayers],
  )

  const swissData = useMemo(
    () => (format === 'swiss' && !swissInvalid ? generateSwiss(effectivePlayers, effectiveSwissRounds) : null),
    [format, effectivePlayers, swissInvalid, effectiveSwissRounds],
  )

  const doubleElimLosersRounds = useMemo((): Match[][] | null => {
    if (format !== 'double_elimination') return null
    const size = nextPow2(Math.max(effectivePlayers.length, 2))
    const wrRounds = Math.log2(size) // number of WB rounds
    const lrCount = (wrRounds - 1) * 2
    const rounds: Match[][] = []
    for (let li = 0; li < lrCount; li++) {
      const mc = Math.max(1, size / Math.pow(2, Math.floor(li / 2) + 2))
      const round: Match[] = []
      for (let i = 0; i < mc; i++) round.push({ id: `lr${li}-${i}`, p1: 'TBD', p2: 'TBD' })
      rounds.push(round)
    }
    return rounds
  }, [format, effectivePlayers])

  return (
    <div className="min-h-screen">
      <div className="bleyd-page-shell bleyd-page-shell--landing flex flex-col">
        <SiteNavbar sticky />

        {/* Header */}
        <section className="relative mt-3 overflow-hidden rounded-md border border-bleyd-accent/30 bg-[#02090b] px-5 py-6">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(100,198,194,0.12),transparent_42%)]" />
          <div className="relative">
            <Badge tone="accent" className="mb-3 rounded-none border-0 bg-[#d9eef1] px-2 py-1 text-[10px] font-bold tracking-[0.16em] text-[#052a2b]">
              BRACKET GENERATOR
            </Badge>
            <h1 className="text-2xl font-semibold italic leading-tight text-white sm:text-4xl">Build Your Bracket</h1>
            <p className="mt-2 max-w-lg text-sm leading-6 text-white/60">
              Pick a format, add your players, and preview the bracket structure instantly.{' '}
              <Link to={routePaths.signup} className="text-bleyd-accent hover:underline">
                Create a real tournament on Bleyd to run it live.
              </Link>
            </p>
          </div>
        </section>

        <div className="mt-3 grid gap-3 lg:grid-cols-[300px_1fr]">

          {/* ── Left panel ── */}
          <div className="flex flex-col gap-3">

            {/* Format picker */}
            <CardInset className="border-bleyd-accent/20 bg-[#02090b] p-4">
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">Tournament Format</p>
              <div className="grid grid-cols-2 gap-2">
                {FORMATS.map((f) => {
                  const isSwissDisabled = f.key === 'swiss' && players.length < SWISS_MIN_PLAYERS
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => !isSwissDisabled && changeFormat(f.key)}
                      className={cn(
                        'flex flex-col items-start overflow-hidden rounded-sm border p-0 text-left transition',
                        format === f.key ? 'border-bleyd-accent/60 bg-bleyd-accent/10' : 'border-white/10 bg-black/30 hover:border-white/25',
                        isSwissDisabled && 'cursor-not-allowed opacity-40',
                      )}
                    >
                      <img src={f.image} alt={f.label} className="h-12 w-full border-b border-white/8 object-cover" />
                      <div className="px-2 py-1.5">
                        <p className={cn('text-[10px] font-semibold uppercase tracking-[0.1em]', format === f.key ? 'text-bleyd-accent' : 'text-white/80')}>
                          {f.label}
                        </p>
                        <p className="mt-0.5 text-[10px] leading-4 text-white/40">{f.description}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </CardInset>

            {/* Player list */}
            <CardInset className="border-bleyd-accent/20 bg-[#02090b] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">Players ({players.length})</p>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={fillSampleNames} className="inline-flex h-6 items-center gap-1 rounded border border-white/12 bg-white/5 px-2 text-[10px] text-white/60 transition hover:border-white/25 hover:text-white/90">
                    <Shuffle className="size-3" /> Sample
                  </button>
                  <button type="button" onClick={clearNames} className="inline-flex h-6 items-center rounded border border-white/12 bg-white/5 px-2 text-[10px] text-white/60 transition hover:border-white/25 hover:text-white/90">
                    Clear
                  </button>
                </div>
              </div>
              <div className="space-y-1.5 overflow-y-auto" style={{ maxHeight: 280 }}>
                {players.map((name, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <span className="w-5 shrink-0 text-right text-[10px] text-white/30">{i + 1}</span>
                    <input
                      type="text"
                      value={name}
                      placeholder={`Player ${i + 1}`}
                      maxLength={24}
                      onChange={(e) => updatePlayer(i, e.target.value)}
                      className="h-7 flex-1 min-w-0 rounded-sm border border-white/10 bg-white/5 px-2 text-[11px] text-white/90 placeholder:text-white/25 outline-none transition focus:border-bleyd-accent/50 focus:bg-bleyd-accent/5"
                    />
                    <button type="button" onClick={() => removePlayer(i)} disabled={players.length <= 2} className="shrink-0 text-white/30 transition hover:text-red-400 disabled:opacity-20">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addPlayer}
                disabled={players.length >= 32}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-dashed border-white/15 py-2 text-[11px] text-white/45 transition hover:border-bleyd-accent/35 hover:text-bleyd-accent/70 disabled:opacity-30"
              >
                <Plus className="size-3.5" />
                Add player {players.length >= 32 ? '(max 32)' : ''}
              </button>
            </CardInset>

            {/* CTA */}
            <CardInset className="border-bleyd-accent/20 bg-[#02090b] p-4">
              <p className="text-[11px] font-semibold text-white/80">Ready to run it for real?</p>
              <p className="mt-1 text-[11px] leading-5 text-white/50">
                Create a tournament on Bleyd — live match reporting, standings, and player management included.
              </p>
              <Link
                to={routePaths.signup}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-sm border border-bleyd-accent/60 bg-bleyd-accent px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_16px_rgba(100,198,194,0.2)] transition hover:bg-[#7bd7d3]"
              >
                <Trophy className="size-3.5" /> Start A Tournament
              </Link>
            </CardInset>
          </div>

          {/* ── Right panel: bracket preview ── */}
          <CardInset className="overflow-hidden border-bleyd-accent/20 bg-[#020c0e] p-4">
            <div className="mb-4 flex items-center gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60">Bracket Preview</p>
              <span className="h-px flex-1 bg-bleyd-accent/15" />
              <Badge tone="accent" className="text-[9px]">{FORMATS.find((f) => f.key === format)?.label}</Badge>
              <Badge tone="muted" className="text-[9px]">{effectivePlayers.length} players</Badge>
            </div>

            {swissInvalid && (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
                <p className="text-sm font-semibold text-white/60">Swiss requires at least {SWISS_MIN_PLAYERS} players</p>
                <p className="text-[11px] text-white/35">
                  Add {SWISS_MIN_PLAYERS - players.length} more player{SWISS_MIN_PLAYERS - players.length !== 1 ? 's' : ''} to use this format.
                </p>
              </div>
            )}

            <div className="overflow-x-auto overflow-y-auto pb-4" style={{ maxHeight: 'calc(100vh - 260px)' }}>

              {/* Single Elimination */}
              {format === 'single_elimination' && (
                <div className="flex gap-5 min-w-max">
                  {baseRounds.map((round, ri) => (
                    <RoundColumn
                      key={ri}
                      matches={round}
                      label={getRoundLabel(ri, baseRounds.length)}
                      roundIndex={ri}
                      showConnectors={ri < baseRounds.length - 1}
                    />
                  ))}
                </div>
              )}

              {/* Double Elimination */}
              {format === 'double_elimination' && doubleElimLosersRounds && (
                <div className="space-y-8 min-w-max">
                  <div>
                    <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/50">Winners Bracket</p>
                    <div className="flex gap-5">
                      {baseRounds.map((round, ri) => (
                        <RoundColumn key={ri} matches={round} label={ri === baseRounds.length - 1 ? 'WB Final' : `WB Round ${ri + 1}`} roundIndex={ri} showConnectors={ri < baseRounds.length - 1} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">Losers Bracket</p>
                    <div className="flex gap-5">
                      {doubleElimLosersRounds.map((round, ri) => (
                        <RoundColumn key={ri} matches={round} label={ri === doubleElimLosersRounds.length - 1 ? 'LB Final' : `LB Round ${ri + 1}`} roundIndex={0} showConnectors={ri < doubleElimLosersRounds.length - 1} />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/50">Grand Final</p>
                    <MatchBox match={{ id: 'gf', p1: 'WB Champion', p2: 'LB Champion' }} />
                  </div>
                </div>
              )}

              {/* Round Robin */}
              {format === 'round_robin' && rrData && (
                <div className="space-y-4 min-w-max">
                  <p className="text-[11px] text-white/40">
                    {effectivePlayers.length} players · {rrData.rounds.length} rounds · {rrData.rounds.reduce((a, r) => a + r.length, 0)} total matches
                  </p>
                  <div className="flex gap-5">
                    {rrData.rounds.map((round, ri) => (
                      <div key={ri} className="flex shrink-0 flex-col items-start">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/70">Round {ri + 1}</p>
                        <div className="flex flex-col gap-2">
                          {round.map((match) => <MatchBox key={match.id} match={match} />)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Swiss */}
              {format === 'swiss' && swissData && !swissInvalid && (
                <div className="space-y-4 min-w-max">
                  <div className="flex items-center gap-4">
                    <p className="text-[11px] text-white/40">
                      {effectivePlayers.length} players · {swissData.rounds.length} rounds · Round 2+ pairings are determined by results in a live tournament.
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5 rounded border border-white/12 bg-black/30 px-2 py-1">
                      <span className="text-[10px] text-white/50">Rounds:</span>
                      <button
                        type="button"
                        onClick={() => setSwissRoundCount((c) => Math.max(swissMinRounds, (c ?? swissMinRounds) - 1))}
                        disabled={effectiveSwissRounds <= swissMinRounds}
                        className="text-white/50 transition hover:text-white/90 disabled:opacity-20"
                      >
                        <ChevronDown className="size-3.5" />
                      </button>
                      <span className="min-w-[1.5rem] text-center text-[11px] font-semibold text-white/90">{effectiveSwissRounds}</span>
                      <button
                        type="button"
                        onClick={() => setSwissRoundCount((c) => Math.min(swissMaxRounds, (c ?? swissMinRounds) + 1))}
                        disabled={effectiveSwissRounds >= swissMaxRounds}
                        className="text-white/50 transition hover:text-white/90 disabled:opacity-20"
                      >
                        <ChevronUp className="size-3.5" />
                      </button>
                      <span className="text-[9px] text-white/30">max {swissMaxRounds}</span>
                    </div>
                  </div>
                  <div className="flex gap-5">
                    {swissData.rounds.map((round, ri) => (
                      <div key={ri} className="flex shrink-0 flex-col items-start">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-bleyd-accent/70">
                          Round {ri + 1}
                          {ri > 0 && <span className="ml-1 text-[9px] normal-case text-white/30">(by record)</span>}
                        </p>
                        <div className="flex flex-col gap-2">
                          {round.map((match) => <MatchBox key={match.id} match={match} />)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </CardInset>
        </div>

        <SiteFooter />
      </div>
    </div>
  )
}
