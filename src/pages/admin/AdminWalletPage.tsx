import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, CreditCard, Landmark, ListOrdered, Save, Search, Settings, Trophy, Upload, Wallet, X } from 'lucide-react'

import { BleydzAmount } from '../../components/branding/BleydzCoin'
import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { toast } from '../../components/ui/toast'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { setWalletSettings } from '../../store/slices/walletSlice'
import {
  approveAdminWalletWithdrawal,
  fetchAdminWalletOverview,
  fetchAdminWalletTopUps,
  fetchAdminWalletTransactions,
  fetchAdminWalletWithdrawals,
  fetchWalletSettings,
  rejectAdminWalletWithdrawal,
  updateWalletSettings,
  type AdminWalletOverview,
  type AdminWalletTransaction,
  type WalletTopUp,
  type WalletWithdrawal,
} from '../../features/wallet/services/walletService'
import { cn } from '../../utils/cn'

type WalletTab = 'withdrawals' | 'topups' | 'ledger' | 'creations' | 'settings'

const LEDGER_CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'tournament_registration', label: 'Registration' },
  { value: 'tournament_creation', label: 'Creation' },
  { value: 'tournament_registration_refund', label: 'Refund' },
  { value: 'top_up', label: 'Top-up' },
  { value: 'withdrawal', label: 'Withdrawal' },
] as const

type LedgerPeriod = 'all' | 'day' | 'week' | 'month' | 'year'

type LedgerPeriodSelection = {
  date: string
  month: string
  year: string
}

const LEDGER_PERIODS: ReadonlyArray<{ value: LedgerPeriod; label: string }> = [
  { value: 'all', label: 'All time' },
  { value: 'day', label: 'Daily' },
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
]

function formatInputDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function createDefaultLedgerPeriodSelection(): LedgerPeriodSelection {
  const today = new Date()

  return {
    date: formatInputDate(today),
    month: formatInputDate(today).slice(0, 7),
    year: String(today.getFullYear()),
  }
}

function parseInputDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const [, year, month, day] = match
  const parsed = new Date(Number(year), Number(month) - 1, Number(day))
  if (formatInputDate(parsed) !== value) return null

  return parsed
}

// Resolve the selected calendar period into the inclusive [from, to] range used
// by the admin wallet endpoint's date filters.
function computeLedgerRange(
  period: LedgerPeriod,
  selection: LedgerPeriodSelection,
): { from?: string; to?: string } | null {
  if (period === 'all') {
    return {}
  }

  if (period === 'day') {
    const selectedDate = parseInputDate(selection.date)
    return selectedDate ? { from: selection.date, to: selection.date } : null
  }

  if (period === 'week') {
    const selectedDate = parseInputDate(selection.date)
    if (!selectedDate) return null

    const monday = new Date(selectedDate)
    const daysSinceMonday = selectedDate.getDay() === 0 ? 6 : selectedDate.getDay() - 1
    monday.setDate(selectedDate.getDate() - daysSinceMonday)

    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)

    return { from: formatInputDate(monday), to: formatInputDate(sunday) }
  }

  if (period === 'month') {
    const match = /^(\d{4})-(\d{2})$/.exec(selection.month)
    if (!match) return null

    const year = Number(match[1])
    const month = Number(match[2])
    if (year < 1000 || month < 1 || month > 12) return null

    const lastDay = new Date(year, month, 0)
    return { from: `${selection.month}-01`, to: formatInputDate(lastDay) }
  }

  if (!/^\d{4}$/.test(selection.year) || Number(selection.year) < 1000) return null

  return { from: `${selection.year}-01-01`, to: `${selection.year}-12-31` }
}

const defaultOverview: AdminWalletOverview = {
  wallets_total: 0,
  pending_withdrawals_count: 0,
  pending_withdrawals_bz: '0.00',
  approved_withdrawals_bz: '0.00',
  approved_withdrawals_net_bz: '0.00',
  withdrawal_fees_earned_bz: '0.00',
  paid_topups_php: '0.00',
  paid_topups_bz: '0.00',
  tournament_creation_collected_bz: '0.00',
  tournament_registration_collected_bz: '0.00',
  treasury_cash_in_php: '0.00',
  treasury_cash_out_php: '0.00',
  treasury_balance_php: '0.00',
}

function formatCategoryLabel(category: string) {
  return category
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

// Owner cell: surface the child initiator when a transaction was initiated by a
// child profile, noting the parent wallet the funds came from (PRD-49). The API
// already returns actor_name/actor_kind/funding_account_name.
function LedgerOwner({ row }: { row: AdminWalletTransaction }) {
  if (row.actor_kind === 'child' && row.actor_name) {
    return (
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span>{row.actor_name}</span>
          <span className="rounded-sm border border-white/15 bg-white/5 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/60">
            Child
          </span>
        </div>
        {row.funding_account_name ? (
          <div className="text-[11px] text-white/45">funded by {row.funding_account_name}</div>
        ) : null}
      </div>
    )
  }

  return <>{row.counterparty_name ?? `User #${row.user_id}`}</>
}

function formatFeeRateDisplay(value: string) {
  const parsed = Number.parseFloat(value)
  if (Number.isNaN(parsed)) return '0.00'
  return parsed.toFixed(2)
}

function formatMoneyDisplay(value: string) {
  const parsed = Number.parseFloat(value)
  if (Number.isNaN(parsed)) return '0.00'
  return parsed.toFixed(2)
}

const defaultApprovalForm = {
  payout_sender_name: 'Bleyd PH',
  payout_sender_mobile: '',
  payout_reference: '',
  admin_notes: '',
}

function formatDateTime(value?: string | null) {
  if (!value) return 'N/A'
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

function statusTone(status: string): 'accent' | 'muted' | 'warning' {
  if (status === 'approved' || status === 'paid') return 'accent'
  if (status === 'pending') return 'warning'
  return 'muted'
}

export function AdminWalletPage() {
  const dispatch = useAppDispatch()
  const sharedMinimumTopUpPhp = useAppSelector((state) => state.wallet.minimumTopUpPhp)
  const [activeTab, setActiveTab] = useState<WalletTab>('withdrawals')
  const [overview, setOverview] = useState<AdminWalletOverview>(defaultOverview)
  const [withdrawals, setWithdrawals] = useState<WalletWithdrawal[]>([])
  const [topUps, setTopUps] = useState<WalletTopUp[]>([])
  const [feeRate, setFeeRate] = useState('0.00')
  const [minimumTopUpPhp, setMinimumTopUpPhp] = useState(sharedMinimumTopUpPhp)
  const [creationFeeBz, setCreationFeeBz] = useState('25.00')
  const [minimumWithdrawalBz, setMinimumWithdrawalBz] = useState('50.00')
  const [ledgerRows, setLedgerRows] = useState<AdminWalletTransaction[]>([])
  const [ledgerCategory, setLedgerCategory] = useState<string>('all')
  const [ledgerSearch, setLedgerSearch] = useState('')
  const [ledgerPeriod, setLedgerPeriod] = useState<LedgerPeriod>('all')
  const [ledgerPeriodSelection, setLedgerPeriodSelection] = useState(createDefaultLedgerPeriodSelection)
  const [creationRows, setCreationRows] = useState<AdminWalletTransaction[]>([])
  const [isLoadingLedger, setIsLoadingLedger] = useState(false)
  const [withdrawalFilter, setWithdrawalFilter] = useState<WalletWithdrawal['status'] | 'all'>('pending')
  const [isLoading, setIsLoading] = useState(true)
  const [actioningId, setActioningId] = useState<number | null>(null)
  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [approvalTarget, setApprovalTarget] = useState<WalletWithdrawal | null>(null)
  const [approvalForm, setApprovalForm] = useState(defaultApprovalForm)
  const [approvalReceipt, setApprovalReceipt] = useState<File | null>(null)
  const [rejectionTarget, setRejectionTarget] = useState<WalletWithdrawal | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')

  const loadWalletAdminData = useCallback(async (nextFilter: WalletWithdrawal['status'] | 'all') => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const [overviewData, withdrawalData, topUpData, settingsData] = await Promise.all([
        fetchAdminWalletOverview(),
        fetchAdminWalletWithdrawals(nextFilter),
        fetchAdminWalletTopUps(),
        fetchWalletSettings(),
      ])

      setOverview(overviewData)
      setWithdrawals(withdrawalData)
      setTopUps(topUpData)
      setFeeRate(formatFeeRateDisplay(settingsData.withdrawal_fee_rate_percent))
      setMinimumTopUpPhp(settingsData.minimum_top_up_php)
      setCreationFeeBz(settingsData.tournament_creation_fee_bz)
      setMinimumWithdrawalBz(settingsData.minimum_withdrawal_bz)
      dispatch(setWalletSettings(settingsData))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load wallet data.')
    } finally {
      setIsLoading(false)
    }
  }, [dispatch])

  useEffect(() => {
    void loadWalletAdminData(withdrawalFilter)
  }, [loadWalletAdminData, withdrawalFilter])

  const loadLedger = useCallback(
    async (
      category: string,
      search: string,
      period: LedgerPeriod,
      periodSelection: LedgerPeriodSelection,
    ) => {
      const range = computeLedgerRange(period, periodSelection)
      if (!range) {
        setLedgerRows([])
        setIsLoadingLedger(false)
        return
      }

      setIsLoadingLedger(true)
      try {
        const rows = await fetchAdminWalletTransactions({
          ...(category === 'all' ? {} : { category }),
          ...(search.trim() ? { search: search.trim() } : {}),
          ...range,
        })
        setLedgerRows(rows)
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to load wallet ledger.')
      } finally {
        setIsLoadingLedger(false)
      }
    },
    [],
  )

  const loadCreations = useCallback(async () => {
    setIsLoadingLedger(true)
    try {
      const rows = await fetchAdminWalletTransactions({ category: 'tournament_creation' })
      setCreationRows(rows)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load creation log.')
    } finally {
      setIsLoadingLedger(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'creations') {
      void loadCreations()
      return
    }
    if (activeTab !== 'ledger') {
      return
    }

    // Debounced so typing in the name search doesn't fire a request per keystroke;
    // category/period changes are debounced too (harmless, keeps one code path).
    const handle = window.setTimeout(() => {
      void loadLedger(ledgerCategory, ledgerSearch, ledgerPeriod, ledgerPeriodSelection)
    }, 300)

    return () => {
      window.clearTimeout(handle)
    }
  }, [activeTab, ledgerCategory, ledgerSearch, ledgerPeriod, ledgerPeriodSelection, loadLedger, loadCreations])

  function handleFilterChange(nextFilter: WalletWithdrawal['status'] | 'all') {
    setWithdrawalFilter(nextFilter)
  }

  function openApproval(item: WalletWithdrawal) {
    setApprovalTarget(item)
    setApprovalForm(defaultApprovalForm)
    setApprovalReceipt(null)
  }

  function openRejection(item: WalletWithdrawal) {
    setRejectionTarget(item)
    setRejectionReason('')
  }

  async function handleApproveWithdrawal() {
    if (!approvalTarget || actioningId !== null) return

    if (!approvalForm.payout_reference.trim()) {
      toast({
        title: 'Reference required',
        description: 'Enter the GCash reference number for this payout.',
        variant: 'destructive',
        duration: 6000,
      })
      return
    }

    if (!approvalReceipt) {
      toast({
        title: 'Receipt required',
        description: 'Upload the GCash transaction receipt before approving.',
        variant: 'destructive',
        duration: 6000,
      })
      return
    }

    setActioningId(approvalTarget.id)
    setFeedbackMessage(null)

    try {
      await approveAdminWalletWithdrawal(approvalTarget.id, {
        // PRD-51 (PRD-39): sender name/mobile removed from the payout process —
        // the GCash reference + receipt + admin notes are the record of record.
        payout_sender_name: null,
        payout_sender_mobile: null,
        payout_reference: approvalForm.payout_reference.trim(),
        admin_notes: approvalForm.admin_notes.trim() || null,
        payout_receipt: approvalReceipt,
      })
      toast({ title: 'Withdrawal approved', description: 'The player can now view the payout receipt.', variant: 'success' })
      setApprovalTarget(null)
      void loadWalletAdminData(withdrawalFilter)
    } catch (error) {
      toast({
        title: 'Approval failed',
        description: error instanceof Error ? error.message : 'Unable to approve withdrawal.',
        variant: 'destructive',
        duration: 6000,
      })
    } finally {
      setActioningId(null)
    }
  }

  async function handleRejectWithdrawal() {
    if (!rejectionTarget || actioningId !== null) return

    if (rejectionReason.trim().length < 3) {
      toast({
        title: 'Reason required',
        description: 'Add a clear rejection reason for the player.',
        variant: 'destructive',
        duration: 6000,
      })
      return
    }

    setActioningId(rejectionTarget.id)
    setFeedbackMessage(null)

    try {
      await rejectAdminWalletWithdrawal(rejectionTarget.id, { rejection_reason: rejectionReason.trim() })
      toast({ title: 'Withdrawal rejected', description: 'The player can now view the rejection reason.', variant: 'success' })
      setRejectionTarget(null)
      void loadWalletAdminData(withdrawalFilter)
    } catch (error) {
      toast({
        title: 'Rejection failed',
        description: error instanceof Error ? error.message : 'Unable to reject withdrawal.',
        variant: 'destructive',
        duration: 6000,
      })
    } finally {
      setActioningId(null)
    }
  }

  async function handleReview(id: number, status: 'approved' | 'rejected') {
    if (actioningId !== null) return
    const item = withdrawals.find((withdrawal) => withdrawal.id === id)
    if (!item) return

    if (status === 'approved') {
      openApproval(item)
    } else {
      openRejection(item)
    }
  }

  async function handleSaveSettings() {
    if (isSavingSettings) return
    setIsSavingSettings(true)
    setFeedbackMessage(null)

    const submittedMinimumTopUpPhp = formatMoneyDisplay(minimumTopUpPhp)

    try {
      const settings = await updateWalletSettings({
        withdrawal_fee_rate_percent: feeRate,
        minimum_top_up_php: minimumTopUpPhp,
        tournament_creation_fee_bz: creationFeeBz,
        minimum_withdrawal_bz: minimumWithdrawalBz,
      })
      setFeeRate(formatFeeRateDisplay(settings.withdrawal_fee_rate_percent))
      setMinimumTopUpPhp(submittedMinimumTopUpPhp)
      setCreationFeeBz(settings.tournament_creation_fee_bz)
      setMinimumWithdrawalBz(settings.minimum_withdrawal_bz)
      dispatch(setWalletSettings({
        withdrawal_fee_rate_percent: settings.withdrawal_fee_rate_percent,
        minimum_top_up_php: submittedMinimumTopUpPhp,
      }))
      setFeedbackMessage('Wallet settings updated.')
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to update wallet settings.')
    } finally {
      setIsSavingSettings(false)
    }
  }

  const selectedLedgerRange = computeLedgerRange(ledgerPeriod, ledgerPeriodSelection)

  return (
    <section className="min-h-[calc(100vh-8.5rem)] rounded-md border border-bleyd-accent/20 bg-black/35 p-3">
      <Card className="flex min-h-[calc(100vh-10rem)] flex-col border-white/10 bg-black/35">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle>Wallet Operations</CardTitle>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['withdrawals', 'Withdrawals', Landmark],
                ['topups', 'Top-ups', CreditCard],
                ['ledger', 'Ledger', ListOrdered],
                ['creations', 'Creations', Trophy],
                ['settings', 'Settings', Settings],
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
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3 pt-3">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Player Wallets</p>
              <p className="mt-1 font-display text-xl text-white">{overview.wallets_total}</p>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Cash In</p>
              <p className="mt-1 font-display text-xl text-bleyd-accent">{overview.treasury_cash_in_php} PHP</p>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Cash Out</p>
              <p className="mt-1 font-display text-xl text-white">{overview.treasury_cash_out_php} PHP</p>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Creation Collected</p>
              <div className="mt-1">
                <BleydzAmount
                  value={overview.tournament_creation_collected_bz}
                  className="font-display text-xl text-bleyd-accent"
                  valueClassName="leading-none"
                  iconClassName="size-4"
                  suffixClassName="tracking-[0.14em]"
                />
              </div>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Registration Collected</p>
              <div className="mt-1">
                <BleydzAmount
                  value={overview.tournament_registration_collected_bz}
                  className="font-display text-xl text-bleyd-accent"
                  valueClassName="leading-none"
                  iconClassName="size-4"
                  suffixClassName="tracking-[0.14em]"
                />
              </div>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Fees Earned</p>
              <div className="mt-1">
                <BleydzAmount
                  value={overview.withdrawal_fees_earned_bz}
                  className="font-display text-xl text-bleyd-accent"
                  valueClassName="leading-none"
                  iconClassName="size-4"
                  suffixClassName="tracking-[0.14em]"
                />
              </div>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Treasury Balance</p>
              <p className="mt-1 font-display text-xl text-[#f2b36f]">{overview.treasury_balance_php} PHP</p>
            </CardInset>
            <CardInset className="bg-black/30 px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Pending Withdrawals</p>
              <p className="mt-1 font-display text-xl text-white">{overview.pending_withdrawals_count}</p>
              <div className="mt-0.5 flex items-center gap-1">
                <BleydzAmount
                  value={overview.pending_withdrawals_bz}
                  className="text-xs text-white/45"
                  valueClassName="leading-none"
                  iconClassName="size-3"
                  suffixClassName="tracking-[0.14em]"
                />
                <span className="text-xs text-white/45">pending</span>
              </div>
            </CardInset>
          </div>

          {feedbackMessage ? (
            <p className={cn('text-xs', feedbackMessage.toLowerCase().includes('unable') || feedbackMessage.toLowerCase().includes('insufficient') ? 'text-[#f2b36f]' : 'text-bleyd-accent')}>
              {feedbackMessage}
            </p>
          ) : null}

          {isLoading ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-white/72">Loading wallet data...</div>
          ) : errorMessage ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
          ) : activeTab === 'withdrawals' ? (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
                  Withdrawal Review Queue
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => void handleFilterChange(status)}
                      className={cn(
                        'rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em]',
                        withdrawalFilter === status
                          ? 'border-bleyd-accent/55 bg-bleyd-accent/12 text-bleyd-accent'
                          : 'border-white/10 bg-white/5 text-white/60',
                      )}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
              <CardInset className="min-h-[24rem] flex-1 p-0">
                {withdrawals.length === 0 ? (
                  <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No withdrawal requests found.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-white/8">
                      <thead>
                        <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                          <th className="px-3 py-2.5">Player</th>
                          <th className="px-3 py-2.5">Bank / E-wallet</th>
                          <th className="px-3 py-2.5">Amount</th>
                          <th className="px-3 py-2.5">Net</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Submitted</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {withdrawals.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-3 text-sm text-white">
                              <p>{item.user?.blader_name ?? `User #${item.user_id}`}</p>
                              <p className="text-xs text-white/45">{item.user?.email ?? ''}</p>
                              {item.user_notes ? (
                                <p className="mt-1 max-w-[240px] text-xs italic text-white/55" title={item.user_notes}>
                                  “{item.user_notes}”
                                </p>
                              ) : null}
                            </td>
                            <td className="px-3 py-3 text-sm text-white/75">
                              <p>{item.bank_name}</p>
                              <p className="text-xs text-white/60">{item.account_name}</p>
                              <p className="text-xs text-white/45">{item.account_number}</p>
                            </td>
                            <td className="px-3 py-3 text-sm text-white">{item.amount_bz} BZ</td>
                            <td className="px-3 py-3 text-sm text-white/75">
                              <p>{item.net_bz} BZ</p>
                              <p className="text-xs text-white/45">Fee {item.fee_bz} BZ</p>
                            </td>
                            <td className="px-3 py-3"><Badge tone={statusTone(item.status)}>{item.status}</Badge></td>
                            <td className="px-3 py-3 text-sm text-white/60">
                              <p>{formatDateTime(item.created_at)}</p>
                              {item.processing_due_at && item.status === 'pending' ? (
                                <p className={cn('text-xs', item.is_overdue ? 'text-red-300' : 'text-[#f2b36f]')}>
                                  Due {formatDateTime(item.processing_due_at)}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex justify-end gap-1.5">
                                <button type="button" onClick={() => void handleReview(item.id, 'approved')} disabled={item.status !== 'pending' || actioningId === item.id} className="inline-flex size-7 items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 text-bleyd-accent disabled:cursor-not-allowed disabled:opacity-35" aria-label="Approve withdrawal">
                                  <Check className="size-3.5" aria-hidden="true" />
                                </button>
                                <button type="button" onClick={() => void handleReview(item.id, 'rejected')} disabled={item.status !== 'pending' || actioningId === item.id} className="inline-flex size-7 items-center justify-center rounded-sm border border-red-500/35 bg-red-500/10 text-red-400 disabled:cursor-not-allowed disabled:opacity-35" aria-label="Reject withdrawal">
                                  <X className="size-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardInset>
            </div>
          ) : activeTab === 'topups' ? (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              {topUps.length === 0 ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No top-up transactions yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/8">
                    <thead>
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                        <th className="px-3 py-2.5">Player</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Reference</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {topUps.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-3 text-sm text-white">{item.user?.blader_name ?? `User #${item.user_id}`}</td>
                          <td className="px-3 py-3 text-sm text-white">{item.amount_bz} BZ</td>
                          <td className="px-3 py-3 text-xs text-white/55">{item.reference}</td>
                          <td className="px-3 py-3"><Badge tone={statusTone(item.status)}>{item.status}</Badge></td>
                          <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(item.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardInset>
          ) : activeTab === 'ledger' ? (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">Category</span>
                  <span className="relative block">
                    <select
                      aria-label="Ledger category"
                      value={ledgerCategory}
                      onChange={(event) => setLedgerCategory(event.target.value)}
                      className="h-9 w-full appearance-none rounded-sm border border-white/10 bg-black/30 pl-3 pr-9 text-xs font-semibold uppercase tracking-[0.08em] text-white focus:border-bleyd-accent/55 focus:outline-none sm:w-48"
                    >
                      {LEDGER_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value} className="bg-[#080b0b] text-white">
                          {category.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-bleyd-accent" aria-hidden="true" />
                  </span>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">Period</span>
                  <span className="relative block">
                    <select
                      aria-label="Ledger period"
                      value={ledgerPeriod}
                      onChange={(event) => setLedgerPeriod(event.target.value as LedgerPeriod)}
                      className="h-9 w-full appearance-none rounded-sm border border-white/10 bg-black/30 pl-3 pr-9 text-xs font-semibold uppercase tracking-[0.08em] text-white focus:border-bleyd-accent/55 focus:outline-none sm:w-40"
                    >
                      {LEDGER_PERIODS.map((period) => (
                        <option key={period.value} value={period.value} className="bg-[#080b0b] text-white">
                          {period.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-bleyd-accent" aria-hidden="true" />
                  </span>
                </label>
                {ledgerPeriod === 'day' || ledgerPeriod === 'week' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">
                      {ledgerPeriod === 'day' ? 'Date' : 'Week containing'}
                    </span>
                    <input
                      type="date"
                      aria-label={ledgerPeriod === 'day' ? 'Ledger date' : 'Ledger week containing date'}
                      value={ledgerPeriodSelection.date}
                      onChange={(event) => setLedgerPeriodSelection((current) => ({ ...current, date: event.target.value }))}
                      className="h-9 rounded-sm border border-white/10 bg-black/30 px-3 text-xs text-white [color-scheme:dark] focus:border-bleyd-accent/55 focus:outline-none"
                    />
                  </label>
                ) : ledgerPeriod === 'month' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">Month</span>
                    <input
                      type="month"
                      aria-label="Ledger month"
                      value={ledgerPeriodSelection.month}
                      onChange={(event) => setLedgerPeriodSelection((current) => ({ ...current, month: event.target.value }))}
                      className="h-9 rounded-sm border border-white/10 bg-black/30 px-3 text-xs text-white [color-scheme:dark] focus:border-bleyd-accent/55 focus:outline-none"
                    />
                  </label>
                ) : ledgerPeriod === 'year' ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">Year</span>
                    <input
                      type="number"
                      min="1000"
                      max="9999"
                      inputMode="numeric"
                      aria-label="Ledger year"
                      value={ledgerPeriodSelection.year}
                      onChange={(event) => setLedgerPeriodSelection((current) => ({ ...current, year: event.target.value }))}
                      className="h-9 w-full rounded-sm border border-white/10 bg-black/30 px-3 text-xs text-white focus:border-bleyd-accent/55 focus:outline-none sm:w-24"
                    />
                  </label>
                ) : null}
                <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:ml-auto sm:w-64">
                  <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
                  <input
                    type="search"
                    name="admin-ledger-search"
                    autoComplete="off"
                    aria-label="Search transactions by player name or email"
                    placeholder="Search player name or email…"
                    value={ledgerSearch}
                    onChange={(event) => setLedgerSearch(event.target.value)}
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                  />
                </label>
              </div>
              {ledgerPeriod !== 'all' ? (
                <p className="text-xs text-white/50" role="status">
                  Showing {selectedLedgerRange?.from && selectedLedgerRange.to
                    ? `${selectedLedgerRange.from} – ${selectedLedgerRange.to}`
                    : 'a valid period once selected'}
                </p>
              ) : null}
              <CardInset className="min-h-[24rem] flex-1 p-0">
                {isLoadingLedger ? (
                  <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">Loading ledger...</div>
                ) : ledgerRows.length === 0 ? (
                  <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No transactions found.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-white/8">
                      <thead>
                        <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                          <th className="px-3 py-2.5">Category</th>
                          <th className="px-3 py-2.5">Owner</th>
                          <th className="px-3 py-2.5">Tournament</th>
                          <th className="px-3 py-2.5">Amount</th>
                          <th className="px-3 py-2.5">Reference</th>
                          <th className="px-3 py-2.5">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {ledgerRows.map((row) => (
                          <tr key={row.id}>
                            <td className="px-3 py-3 text-xs text-white/70">{formatCategoryLabel(row.category)}</td>
                            <td className="px-3 py-3 text-sm text-white"><LedgerOwner row={row} /></td>
                            <td className="px-3 py-3 text-sm text-white/70">{row.tournament?.title ?? '—'}</td>
                            <td className={cn('px-3 py-3 text-sm', row.type === 'credit' ? 'text-bleyd-accent' : 'text-[#f2b36f]')}>
                              {row.type === 'credit' ? '+' : '−'}{row.amount_bz} BZ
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
            </div>
          ) : activeTab === 'creations' ? (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              {isLoadingLedger ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">Loading creation log...</div>
              ) : creationRows.length === 0 ? (
                <div className="flex min-h-[24rem] items-center justify-center px-4 py-5 text-sm text-white/60">No tournament creations logged yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-white/8">
                    <thead>
                      <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                        <th className="px-3 py-2.5">Tournament</th>
                        <th className="px-3 py-2.5">Organizer</th>
                        <th className="px-3 py-2.5">Fee</th>
                        <th className="px-3 py-2.5">Paid / Free</th>
                        <th className="px-3 py-2.5">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/6">
                      {creationRows.map((row) => {
                        const isFree = Number(row.amount_bz) === 0
                        return (
                          <tr key={row.id}>
                            <td className="px-3 py-3 text-sm text-white">{row.tournament?.title ?? '—'}</td>
                            <td className="px-3 py-3 text-sm text-white/70"><LedgerOwner row={row} /></td>
                            <td className="px-3 py-3 text-sm text-white">{row.amount_bz} BZ</td>
                            <td className="px-3 py-3">
                              <Badge tone={isFree ? 'muted' : 'accent'}>{isFree ? 'Free' : 'Paid'}</Badge>
                            </td>
                            <td className="px-3 py-3 text-sm text-white/60">{formatDateTime(row.created_at)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardInset>
          ) : (
            <CardInset className="min-h-[24rem] flex-1 p-4">
              <div className="flex flex-wrap items-end gap-3 border-b border-white/8 pb-4">
                <div className="min-w-[18rem] flex-1 space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Withdrawal fee percent</label>
                  <input type="number" inputMode="decimal" min="0" max="100" step="0.01" value={feeRate} onChange={(event) => setFeeRate(event.target.value)} onBlur={() => setFeeRate((current) => formatFeeRateDisplay(current))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none" />
                </div>
                <div className="min-w-[18rem] flex-1 space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Minimum top-up PHP</label>
                  <input type="number" inputMode="decimal" min="0.01" step="0.01" value={minimumTopUpPhp} onChange={(event) => setMinimumTopUpPhp(event.target.value)} onBlur={() => setMinimumTopUpPhp((current) => formatMoneyDisplay(current))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none" />
                </div>
                <div className="min-w-[18rem] flex-1 space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Tournament creation price BZ</label>
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={creationFeeBz} onChange={(event) => setCreationFeeBz(event.target.value)} onBlur={() => setCreationFeeBz((current) => formatMoneyDisplay(current))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none" />
                </div>
                <div className="min-w-[18rem] flex-1 space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Minimum withdrawal BZ</label>
                  <input type="number" inputMode="decimal" min="0.01" step="0.01" value={minimumWithdrawalBz} onChange={(event) => setMinimumWithdrawalBz(event.target.value)} onBlur={() => setMinimumWithdrawalBz((current) => formatMoneyDisplay(current))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none" />
                </div>
                <button type="button" onClick={() => void handleSaveSettings()} disabled={isSavingSettings} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-wait disabled:opacity-60">
                  <Save className="size-3.5" aria-hidden="true" />
                  {isSavingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </CardInset>
          )}
        </CardContent>
      </Card>
      <Dialog open={approvalTarget !== null} onOpenChange={(open) => !open && setApprovalTarget(null)}>
        <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Approve Withdrawal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/70">
              <p>{approvalTarget?.user?.blader_name ?? `User #${approvalTarget?.user_id ?? ''}`}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-white/45">
                <span>Net payout</span>
                <BleydzAmount
                  value={approvalTarget?.net_bz ?? '0.00'}
                  className="text-xs text-white/45"
                  valueClassName="leading-none"
                  iconClassName="size-3"
                  suffixClassName="tracking-[0.14em]"
                />
                <span>to {approvalTarget?.bank_name ?? 'N/A'} · {approvalTarget?.account_number ?? 'N/A'}</span>
              </div>
              {approvalTarget?.user_notes ? (
                <p className="mt-1.5 text-xs italic text-white/60">
                  Player note: “{approvalTarget.user_notes}”
                </p>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">GCash reference <span className="text-bleyd-accent">*</span></label>
                <input value={approvalForm.payout_reference} onChange={(event) => setApprovalForm((current) => ({ ...current, payout_reference: event.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Receipt image</label>
                <label className="flex h-9 cursor-pointer items-center justify-between gap-2 rounded-sm border border-white/15 bg-black/30 px-3 text-sm text-white/70 hover:border-bleyd-accent/45">
                  <span className="truncate">{approvalReceipt?.name ?? 'Upload JPG, PNG, or WebP'}</span>
                  <Upload className="size-4 shrink-0 text-bleyd-accent" aria-hidden="true" />
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setApprovalReceipt(event.target.files?.[0] ?? null)} />
                </label>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Admin notes</label>
              <textarea rows={3} value={approvalForm.admin_notes} onChange={(event) => setApprovalForm((current) => ({ ...current, admin_notes: event.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none" />
            </div>
          </div>
          <DialogFooter>
            <button type="button" onClick={() => setApprovalTarget(null)} className="h-9 rounded-sm border border-white/12 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70">Cancel</button>
            <button type="button" onClick={() => void handleApproveWithdrawal()} disabled={actioningId === approvalTarget?.id} className="h-9 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black disabled:cursor-wait disabled:opacity-60">
              {actioningId === approvalTarget?.id ? 'Sending...' : 'Send Receipt'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectionTarget !== null} onOpenChange={(open) => !open && setRejectionTarget(null)}>
        <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Reject Withdrawal</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Reason</label>
            <textarea rows={4} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none" />
          </div>
          <DialogFooter>
            <button type="button" onClick={() => setRejectionTarget(null)} className="h-9 rounded-sm border border-white/12 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70">Cancel</button>
            <button type="button" onClick={() => void handleRejectWithdrawal()} disabled={actioningId === rejectionTarget?.id} className="h-9 rounded-sm border border-red-500/45 bg-red-500/15 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-red-200 disabled:cursor-wait disabled:opacity-60">
              {actioningId === rejectionTarget?.id ? 'Rejecting...' : 'Save Reason'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

export default AdminWalletPage
