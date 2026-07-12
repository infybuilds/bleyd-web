import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Baby, CreditCard, Swords, Trophy } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { cn } from '../../utils/cn'
import { routePaths } from '../../routes/route-paths'
import {
  fetchAdminChild,
  fetchAdminChildBattles,
  fetchAdminChildPayments,
  fetchAdminChildTournaments,
  type AdminChild,
  type AdminUserBattle,
  type AdminUserPayment,
  type AdminUserTournament,
} from '../../features/admin/services/adminService'

type DetailTab = 'payments' | 'battles' | 'tournaments'

function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed)
}

function formatLabel(value: string) {
  return value
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function AdminChildDetailPage() {
  const params = useParams()
  const childId = Number(params.childId)

  const [child, setChild] = useState<AdminChild | null>(null)
  const [activeTab, setActiveTab] = useState<DetailTab>('payments')
  const [payments, setPayments] = useState<AdminUserPayment[]>([])
  const [battles, setBattles] = useState<AdminUserBattle[]>([])
  const [tournaments, setTournaments] = useState<AdminUserTournament[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const load = useCallback(async (tab: DetailTab) => {
    if (!Number.isFinite(childId) || childId <= 0) {
      setErrorMessage('Invalid child id.')
      return
    }
    setIsLoading(true)
    setErrorMessage(null)
    try {
      if (tab === 'payments') {
        setPayments(await fetchAdminChildPayments(childId))
      } else if (tab === 'battles') {
        setBattles(await fetchAdminChildBattles(childId))
      } else {
        setTournaments(await fetchAdminChildTournaments(childId))
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load child activity.')
    } finally {
      setIsLoading(false)
    }
  }, [childId])

  useEffect(() => {
    void load(activeTab)
  }, [load, activeTab])

  useEffect(() => {
    if (!Number.isFinite(childId) || childId <= 0) return
    fetchAdminChild(childId).then(setChild).catch(() => setChild(null))
  }, [childId])

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
      <Card className="flex min-h-[calc(100vh-10rem)] flex-col border-white/10 bg-black/35">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Link
                to={routePaths.adminPlayers}
                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55 transition hover:text-white"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Players
              </Link>
              <CardTitle>{child?.blader_name ?? `Child #${Number.isFinite(childId) ? childId : '—'}`}</CardTitle>
              <Badge tone="accent">Child</Badge>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['payments', 'Payments', CreditCard],
                ['battles', 'Battles', Swords],
                ['tournaments', 'Tournaments', Trophy],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition',
                    activeTab === key
                      ? 'border-bleyd-accent/55 bg-bleyd-accent/12 text-bleyd-accent'
                      : 'border-white/10 bg-white/5 text-white/65 hover:border-white/20 hover:text-white',
                  )}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-white/8 bg-black/20 px-3 py-2 text-xs text-white/60">
            <Baby className="size-3.5 shrink-0 text-bleyd-accent" aria-hidden="true" />
            <span>
              Child account — funds come from the parent's shared wallet
              {child?.parent ? (
                <>
                  {' '}(
                  <Link to={routePaths.adminPlayerDetail(child.parent.id)} className="text-bleyd-accent hover:underline">
                    {child.parent.blader_name ?? `User #${child.parent.id}`}
                  </Link>
                  )
                </>
              ) : null}
              . Children hold no BZ of their own.
            </span>
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3 pt-3">
          {isLoading ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-white/72">Loading activity…</div>
          ) : errorMessage ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
          ) : activeTab === 'payments' ? (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              {payments.length === 0 ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No payments recorded.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/8">
                    <thead>
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Context</th>
                        <th className="px-3 py-2.5">Reference</th>
                        <th className="px-3 py-2.5">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {payments.map((row) => (
                        <tr key={row.id}>
                          <td className="px-3 py-3 text-xs text-white/70">{formatLabel(row.category)}</td>
                          <td className={cn('px-3 py-3 text-sm', row.type === 'credit' ? 'text-bleyd-accent' : 'text-[#f2b36f]')}>
                            {row.type === 'credit' ? '+' : '−'}{row.amount_bz} BZ
                          </td>
                          <td className="px-3 py-3 text-sm text-white/70">
                            <p>{row.tournament?.title ?? row.description ?? '—'}</p>
                            {row.funding_account_name ? (
                              <p className="mt-0.5 text-[11px] text-bleyd-accent/80">funded by {row.funding_account_name}</p>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 text-xs text-white/55">{row.reference}</td>
                          <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(row.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardInset>
          ) : activeTab === 'battles' ? (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              {battles.length === 0 ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No battles recorded.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/8">
                    <thead>
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                        <th className="px-3 py-2.5">Code</th>
                        <th className="px-3 py-2.5">Mode</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Started</th>
                        <th className="px-3 py-2.5">Ended</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {battles.map((row) => (
                        <tr key={row.id}>
                          <td className="px-3 py-3 text-xs text-white/70">{row.duel_code ?? `#${row.id}`}</td>
                          <td className="px-3 py-3 text-sm text-white/70">{row.duel_mode ?? '—'}</td>
                          <td className="px-3 py-3"><Badge tone={row.status === 'completed' ? 'accent' : 'muted'}>{row.status ?? '—'}</Badge></td>
                          <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(row.started_at)}</td>
                          <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(row.ended_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardInset>
          ) : (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              {tournaments.length === 0 ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No tournaments joined.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/8">
                    <thead>
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                        <th className="px-3 py-2.5">Tournament</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Rank</th>
                        <th className="px-3 py-2.5">W / L</th>
                        <th className="px-3 py-2.5">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {tournaments.map((row) => (
                        <tr key={row.id}>
                          <td className="px-3 py-3 text-sm text-white">
                            {row.tournament?.slug ? (
                              <Link to={routePaths.tournamentDetail(row.tournament.slug)} className="text-bleyd-accent transition hover:underline">
                                {row.tournament?.title ?? `#${row.tournament_id}`}
                              </Link>
                            ) : (
                              row.tournament?.title ?? `#${row.tournament_id}`
                            )}
                          </td>
                          <td className="px-3 py-3"><Badge tone="muted">{row.status ?? '—'}</Badge></td>
                          <td className="px-3 py-3 text-sm text-white/70">{row.final_rank ?? '—'}</td>
                          <td className="px-3 py-3 text-sm text-white/70">{row.wins ?? 0} / {row.losses ?? 0}</td>
                          <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(row.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardInset>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

export default AdminChildDetailPage
