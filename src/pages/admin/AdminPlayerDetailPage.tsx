import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CreditCard, Swords, Trophy, Wallet } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { BleydzAmount } from '../../components/branding/BleydzCoin'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { toast } from '../../components/ui/toast'
import { cn } from '../../utils/cn'
import { routePaths } from '../../routes/route-paths'
import { useAppSelector } from '../../store/hooks'
import { canAccessAdminPanel } from '../../features/auth/policies/authPolicy'
import {
  adjustAdminUserBalance,
  fetchAdminUserBattles,
  fetchAdminUserPayments,
  fetchAdminUserTournaments,
  fetchAdminUserWallet,
  type AdminUserBattle,
  type AdminUserPayment,
  type AdminUserTournament,
  type AdminUserWallet,
  type WalletAdjustmentDirection,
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

export function AdminPlayerDetailPage() {
  const params = useParams()
  const userId = Number(params.userId)

  const canAdjust = useAppSelector((state) => canAccessAdminPanel(state.auth))

  const [wallet, setWallet] = useState<AdminUserWallet | null>(null)
  const [activeTab, setActiveTab] = useState<DetailTab>('payments')
  const [payments, setPayments] = useState<AdminUserPayment[]>([])
  const [battles, setBattles] = useState<AdminUserBattle[]>([])
  const [tournaments, setTournaments] = useState<AdminUserTournament[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [adjustOpen, setAdjustOpen] = useState(false)
  const [adjustDirection, setAdjustDirection] = useState<WalletAdjustmentDirection>('credit')
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [adjustError, setAdjustError] = useState<string | null>(null)
  const [isAdjusting, setIsAdjusting] = useState(false)

  const load = useCallback(async (tab: DetailTab) => {
    if (!Number.isFinite(userId) || userId <= 0) {
      setErrorMessage('Invalid player id.')
      return
    }
    setIsLoading(true)
    setErrorMessage(null)
    try {
      if (tab === 'payments') {
        setPayments(await fetchAdminUserPayments(userId))
      } else if (tab === 'battles') {
        setBattles(await fetchAdminUserBattles(userId))
      } else {
        setTournaments(await fetchAdminUserTournaments(userId))
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load player activity.')
    } finally {
      setIsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void load(activeTab)
  }, [load, activeTab])

  const loadWallet = useCallback(async () => {
    if (!Number.isFinite(userId) || userId <= 0) {
      return
    }
    try {
      setWallet(await fetchAdminUserWallet(userId))
    } catch {
      setWallet(null)
    }
  }, [userId])

  useEffect(() => {
    void loadWallet()
  }, [loadWallet])

  const resetAdjustForm = useCallback(() => {
    setAdjustDirection('credit')
    setAdjustAmount('')
    setAdjustReason('')
    setAdjustError(null)
  }, [])

  const handleAdjust = useCallback(async () => {
    const amount = Number(adjustAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setAdjustError('Enter an amount greater than zero.')
      return
    }
    if (adjustReason.trim().length < 3) {
      setAdjustError('A reason of at least 3 characters is required.')
      return
    }

    setIsAdjusting(true)
    setAdjustError(null)
    try {
      const transaction = await adjustAdminUserBalance(
        userId,
        adjustDirection,
        amount.toFixed(2),
        adjustReason.trim(),
      )
      toast({
        title: adjustDirection === 'credit' ? 'BZ added' : 'BZ removed',
        description: `${adjustDirection === 'credit' ? '+' : '−'}${transaction.amount_bz} BZ · ${transaction.reference}`,
        variant: 'success',
      })
      setAdjustOpen(false)
      resetAdjustForm()
      setActiveTab('payments')
      await Promise.all([load('payments'), loadWallet()])
    } catch (error) {
      setAdjustError(error instanceof Error ? error.message : 'Unable to adjust the wallet balance.')
    } finally {
      setIsAdjusting(false)
    }
  }, [adjustAmount, adjustReason, adjustDirection, userId, resetAdjustForm, load, loadWallet])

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
              <CardTitle>Player #{Number.isFinite(userId) ? userId : '—'}</CardTitle>
              {canAdjust ? (
                <button
                  type="button"
                  onClick={() => {
                    resetAdjustForm()
                    setAdjustOpen(true)
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-bleyd-accent/55 bg-bleyd-accent/12 px-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent transition hover:bg-bleyd-accent/20"
                >
                  <Wallet className="size-3.5" aria-hidden="true" />
                  Adjust BZ
                </button>
              ) : null}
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
          {wallet ? (
            <div className="mt-3 flex flex-wrap items-center gap-4 rounded-md border border-white/8 bg-black/20 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">Balance</span>
                <BleydzAmount value={wallet.balance_bz} valueClassName="text-sm font-semibold text-white" iconClassName="size-3.5" />
              </div>
              {wallet.reserved_bz !== '0.00' ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/50">On hold</span>
                  <BleydzAmount value={wallet.reserved_bz} valueClassName="text-sm text-[#f2b36f]" iconClassName="size-3.5" />
                </div>
              ) : null}
            </div>
          ) : null}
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
                            {row.actor_kind === 'child' && row.actor_name ? (
                              <p className="mt-0.5 text-[11px] text-bleyd-accent/80">
                                {row.actor_name}
                                {row.funding_account_name ? ` · funded by ${row.funding_account_name}` : ''}
                              </p>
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

      <Dialog open={adjustOpen} onOpenChange={(open) => { setAdjustOpen(open); if (!open) resetAdjustForm() }}>
        <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust BZ — Player #{Number.isFinite(userId) ? userId : '—'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {(['credit', 'debit'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setAdjustDirection(value)}
                  className={cn(
                    'inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border text-xs font-semibold uppercase tracking-[0.1em] transition',
                    adjustDirection === value
                      ? value === 'credit'
                        ? 'border-bleyd-accent/60 bg-bleyd-accent/15 text-bleyd-accent'
                        : 'border-[#f2b36f]/55 bg-[#f2b36f]/12 text-[#f2b36f]'
                      : 'border-white/12 bg-white/5 text-white/60 hover:text-white/85',
                  )}
                >
                  {value === 'credit' ? 'Add BZ' : 'Remove BZ'}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adjust-amount" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Amount (BZ)</label>
              <input
                id="adjust-amount"
                inputMode="decimal"
                value={adjustAmount}
                onChange={(event) => setAdjustAmount(event.target.value)}
                placeholder="0.00"
                className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="adjust-reason" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Reason</label>
              <textarea
                id="adjust-reason"
                rows={3}
                value={adjustReason}
                onChange={(event) => setAdjustReason(event.target.value)}
                placeholder="Why is this adjustment being made?"
                className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
              />
            </div>
            {adjustError ? <p className="text-xs text-[#f2b36f]">{adjustError}</p> : null}
          </div>
          <DialogFooter>
            <button type="button" onClick={() => setAdjustOpen(false)} className="h-9 rounded-sm border border-white/12 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70">Cancel</button>
            <button
              type="button"
              onClick={() => void handleAdjust()}
              disabled={isAdjusting}
              className="h-9 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black disabled:cursor-wait disabled:opacity-60"
            >
              {isAdjusting ? 'Saving...' : adjustDirection === 'credit' ? 'Add BZ' : 'Remove BZ'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
