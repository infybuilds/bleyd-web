import { useCallback, useEffect, useState } from 'react'
import { useFormik } from 'formik'
import { CreditCard, FileText, History, Landmark, Loader2, Wallet } from 'lucide-react'

import { BleydzAmount } from '../components/branding/BleydzCoin'
import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { toast } from '../components/ui/toast'
import {
  createWalletTopUpCheckout,
  fetchWalletSummary,
  fetchWalletWithdrawalReceipt,
  fetchWalletTransactions,
  fetchWalletWithdrawals,
  listenForWalletSettingsUpdates,
  submitWalletWithdrawal,
  type WalletSummary,
  type WalletTransaction,
  type WalletWithdrawal,
} from '../features/wallet/services/walletService'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { setMinimumTopUpPhp } from '../store/slices/walletSlice'
import { cn } from '../utils/cn'

const emptyWithdrawalForm = {
  amount_bz: '',
  gcash_account_name: '',
  gcash_mobile_number: '',
  user_notes: '',
}

type WithdrawalFormValues = typeof emptyWithdrawalForm

function normalizePhMobileLocal(value: string) {
  const digits = value.replace(/\D/g, '')

  if (digits.startsWith('639')) {
    return digits.slice(2, 12)
  }

  if (digits.startsWith('09')) {
    return digits.slice(1, 11)
  }

  if (digits.startsWith('9')) {
    return digits.slice(0, 10)
  }

  return digits.slice(0, 10)
}

function toApiPhMobile(localMobile: string) {
  return `+63${normalizePhMobileLocal(localMobile)}`
}

function isValidPhMobile(localMobile: string) {
  return /^9\d{9}$/.test(normalizePhMobileLocal(localMobile))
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

function formatWalletTransactionCategory(category: string) {
  switch (category) {
    case 'top_up':
      return 'Top Up'
    case 'withdrawal':
      return 'Withdrawal'
    case 'tournament_creation':
      return 'Tournament Creation'
    case 'tournament_registration':
      return 'Join Tournament'
    default:
      return category
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase())
  }
}

const HISTORY_PAGE_SIZE = 5

export function WalletPage() {
  const dispatch = useAppDispatch()
  const minimumTopUpPhpSetting = useAppSelector((state) => state.wallet.minimumTopUpPhp)
  const defaultMinimumTopUpPhp = '50.00'
  const [wallet, setWallet] = useState<WalletSummary | null>(null)
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [withdrawals, setWithdrawals] = useState<WalletWithdrawal[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [topUpAmount, setTopUpAmount] = useState('')
  const [isStartingTopUp, setIsStartingTopUp] = useState(false)
  const [receiptTarget, setReceiptTarget] = useState<WalletWithdrawal | null>(null)
  const [receiptImageUrl, setReceiptImageUrl] = useState<string | null>(null)
  const [isLoadingReceiptImage, setIsLoadingReceiptImage] = useState(false)
  const [receiptImageError, setReceiptImageError] = useState<string | null>(null)
  const [reasonTarget, setReasonTarget] = useState<WalletWithdrawal | null>(null)
  const [transactionReceiptTarget, setTransactionReceiptTarget] = useState<WalletTransaction | null>(null)
  const [transactionPage, setTransactionPage] = useState(1)

  const withdrawalFormik = useFormik<WithdrawalFormValues>({
    initialValues: emptyWithdrawalForm,
    validate(values) {
      const errors: Partial<Record<keyof WithdrawalFormValues, string>> = {}

      const minimumWithdrawalBz = Number(wallet?.minimum_withdrawal_bz ?? 0)
      if (!values.amount_bz || Number(values.amount_bz) <= 0) {
        errors.amount_bz = 'Enter a withdrawal amount greater than zero.'
      } else if (minimumWithdrawalBz > 0 && Number(values.amount_bz) < minimumWithdrawalBz) {
        errors.amount_bz = `Minimum withdrawal is ${minimumWithdrawalBz.toFixed(2)} BZ.`
      }

      if (!values.gcash_account_name.trim()) {
        errors.gcash_account_name = 'Enter the GCash account name.'
      } else if (values.gcash_account_name.trim().length < 2) {
        errors.gcash_account_name = 'GCash account name is too short.'
      }

      if (!isValidPhMobile(values.gcash_mobile_number)) {
        errors.gcash_mobile_number = 'Enter a valid Philippine mobile number.'
      }

      return errors
    },
    onSubmit: async (values, helpers) => {
      try {
        await submitWalletWithdrawal({
          amount_bz: values.amount_bz,
          gcash_account_name: values.gcash_account_name.trim(),
          gcash_mobile_number: toApiPhMobile(values.gcash_mobile_number),
          user_notes: values.user_notes.trim() || null,
        })

        toast({
          title: 'Withdrawal request submitted',
          description: 'This amount is now on hold and deducted from your balance. It will be refunded if the request is declined.',
          variant: 'success',
        })

        helpers.resetForm()
        void loadWallet()
      } catch (error) {
        toast({
          title: 'Withdrawal request failed',
          description: error instanceof Error ? error.message : 'Unable to submit withdrawal.',
          variant: 'destructive',
          duration: 6000,
        })
      }
    },
  })

  const showWithdrawalErrors = withdrawalFormik.submitCount > 0
  // PRD-40: preview the processing fee and net payout, mirroring the server's minor-unit rounding.
  const withdrawalFeeRatePercent = Number(wallet?.withdrawal_fee_rate_percent ?? 0)
  const withdrawalAmountValue = Number(withdrawalFormik.values.amount_bz)
  const withdrawalNetPreview =
    Number.isFinite(withdrawalAmountValue) && withdrawalAmountValue > 0
      ? (() => {
          const amountMinor = Math.round(withdrawalAmountValue * 100)
          const feeMinor = Math.round((amountMinor * withdrawalFeeRatePercent) / 100)
          const netMinor = Math.max(0, amountMinor - feeMinor)
          return { fee: (feeMinor / 100).toFixed(2), net: (netMinor / 100).toFixed(2) }
        })()
      : null
  const transactionPageCount = Math.max(1, Math.ceil(transactions.length / HISTORY_PAGE_SIZE))
  const paginatedTransactions = transactions.slice((transactionPage - 1) * HISTORY_PAGE_SIZE, transactionPage * HISTORY_PAGE_SIZE)
  const displayMinimumTopUpPhp = minimumTopUpPhpSetting ?? defaultMinimumTopUpPhp

  const loadWallet = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const [summary, transactionData, withdrawalData] = await Promise.all([
        fetchWalletSummary(),
        fetchWalletTransactions(),
        fetchWalletWithdrawals(),
      ])

      setWallet(summary)
      dispatch(setMinimumTopUpPhp(summary.minimum_top_up_php))
      setTransactions(transactionData)
      setWithdrawals(withdrawalData)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load wallet.')
    } finally {
      setIsLoading(false)
    }
  }, [dispatch])

  useEffect(() => {
    void loadWallet()
  }, [loadWallet])

  useEffect(() => {
    const refreshWallet = () => {
      void loadWallet()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshWallet()
      }
    }

    window.addEventListener('focus', refreshWallet)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('focus', refreshWallet)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [loadWallet])

  useEffect(() => {
    const handleWalletSettingsUpdated = () => {
      void fetchWalletSummary()
        .then((summary) => {
          setWallet(summary)
          dispatch(setMinimumTopUpPhp(summary.minimum_top_up_php))
        })
        .catch(() => {
          // Ignore update failures; the regular refresh and click-time check will retry.
        })
    }

    const unsubscribe = listenForWalletSettingsUpdates(handleWalletSettingsUpdated)

    return () => {
      unsubscribe()
    }
  }, [dispatch])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const topUpState = params.get('topup')

    if (topUpState === 'success') {
      toast({
        title: 'Checkout completed',
        description: 'Your payment will be credited after PayMongo confirms it.',
        variant: 'success',
      })
    } else if (topUpState === 'cancelled') {
      toast({
        title: 'Checkout cancelled',
        description: 'No payment was processed.',
        variant: 'warning',
      })
    }

    if (topUpState) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  useEffect(() => {
    setTransactionPage(1)
  }, [transactions.length])

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    const receiptUrl = receiptTarget?.payout_receipt_url

    if (!receiptUrl) {
      setReceiptImageUrl(null)
      setReceiptImageError(null)
      setIsLoadingReceiptImage(false)
      return () => {
        active = false
      }
    }

    setIsLoadingReceiptImage(true)
    setReceiptImageError(null)
    setReceiptImageUrl(null)

    void (async () => {
      try {
        const blob = await fetchWalletWithdrawalReceipt(receiptUrl)
        if (!active) return

        objectUrl = URL.createObjectURL(blob)
        setReceiptImageUrl(objectUrl)
      } catch (error) {
        if (!active) return

        setReceiptImageError(error instanceof Error ? error.message : 'Unable to load withdrawal receipt.')
      } finally {
        if (active) {
          setIsLoadingReceiptImage(false)
        }
      }
    })()

    return () => {
      active = false
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [receiptTarget?.payout_receipt_url])

  async function handleStartTopUp() {
    if (isStartingTopUp) return

    setIsStartingTopUp(true)

    try {
      const latestWallet = await fetchWalletSummary()
      setWallet(latestWallet)
      dispatch(setMinimumTopUpPhp(latestWallet.minimum_top_up_php))

      const amountPhp = Number.parseFloat(topUpAmount)
      const minimumTopUpPhp = Number.parseFloat(
        latestWallet.minimum_top_up_php ?? minimumTopUpPhpSetting ?? defaultMinimumTopUpPhp,
      )

      if (Number.isNaN(amountPhp) || amountPhp <= 0) {
        throw new Error('Enter a valid top-up amount.')
      }

      if (amountPhp < minimumTopUpPhp) {
        throw new Error(`Top-up amount must be at least PHP ${minimumTopUpPhp.toFixed(2)}.`)
      }

      const checkout = await createWalletTopUpCheckout({ amount_php: topUpAmount })
      if (!checkout.checkout_url) {
        throw new Error('PayMongo did not return a checkout URL.')
      }

      window.location.assign(checkout.checkout_url)
    } catch (error) {
      toast({
        title: 'Unable to start checkout',
        description: error instanceof Error ? error.message : 'Unable to start PayMongo checkout.',
        variant: 'destructive',
        duration: 6000,
      })
      setIsStartingTopUp(false)
    }
  }

  return (
    <AuthenticatedPageShell variant="loose">
      <main className="space-y-4 py-4">
        <section className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <CardHeader className="border-b border-white/8">
              <div className="flex items-center gap-2">
                <Wallet className="size-4 text-bleyd-accent" aria-hidden="true" />
                <CardTitle>BLEYDZ Wallet</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {isLoading ? (
                <div className="flex items-center gap-2 text-sm text-white/70">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Loading wallet...
                </div>
              ) : errorMessage ? (
                <p className="text-sm text-[#f2b36f]">{errorMessage}</p>
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <CardInset>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Balance</p>
                      <div className="mt-1">
                        <BleydzAmount
                          value={wallet?.balance_bz ?? '0.00'}
                          className="font-display text-2xl text-white"
                          valueClassName="leading-none"
                          iconClassName="size-4"
                          suffixClassName="tracking-[0.14em]"
                        />
                      </div>
                    </CardInset>
                    <CardInset>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Available</p>
                      <div className="mt-1">
                        <BleydzAmount
                          value={wallet?.available_bz ?? '0.00'}
                          className="font-display text-2xl text-bleyd-accent"
                          valueClassName="leading-none"
                          iconClassName="size-4"
                          suffixClassName="tracking-[0.14em]"
                        />
                      </div>
                    </CardInset>
                    <CardInset>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">On hold</p>
                      <div className="mt-1">
                        <BleydzAmount
                          value={wallet?.reserved_bz ?? '0.00'}
                          className="font-display text-2xl text-white/80"
                          valueClassName="leading-none"
                          iconClassName="size-4"
                          suffixClassName="tracking-[0.14em]"
                        />
                      </div>
                    </CardInset>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-white/8">
              <div className="flex items-center gap-2">
                <CreditCard className="size-4 text-bleyd-accent" aria-hidden="true" />
                <CardTitle>Top Up</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Amount</label>
                <input
                  type="number"
                  min={displayMinimumTopUpPhp}
                  step="0.01"
                  value={topUpAmount}
                  onChange={(event) => setTopUpAmount(event.target.value)}
                  placeholder="PHP amount"
                  className="w-full rounded-sm border border-white/12 bg-black/25 px-3 py-2 text-sm text-white placeholder-white/25"
                />
                <p className="text-[11px] text-white/45">
                  Minimum top-up is PHP {displayMinimumTopUpPhp}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleStartTopUp()}
                disabled={isStartingTopUp}
                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-wait disabled:opacity-60"
              >
                {isStartingTopUp ? 'Opening PayMongo...' : 'Top Up via PayMongo'}
              </button>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-3 lg:grid-cols-[0.9fr_1.1fr]">
          <Card>
            <CardHeader className="border-b border-white/8">
              <div className="flex items-center gap-2">
                <Landmark className="size-4 text-bleyd-accent" aria-hidden="true" />
                <CardTitle>Withdraw</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              <p className="text-xs text-white/55">
                Submitting places the amount on hold and deducts it from your balance right away. If the request is declined, the funds are refunded.
              </p>
              <form onSubmit={withdrawalFormik.handleSubmit} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="withdrawal-amount" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Amount BZ</label>
                    <input
                      id="withdrawal-amount"
                      name="amount_bz"
                      type="number"
                      min="1"
                      value={withdrawalFormik.values.amount_bz}
                      onChange={withdrawalFormik.handleChange}
                      onBlur={withdrawalFormik.handleBlur}
                      aria-invalid={withdrawalFormik.touched.amount_bz && withdrawalFormik.errors.amount_bz ? 'true' : 'false'}
                      className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
                    />
                    {(withdrawalFormik.touched.amount_bz || showWithdrawalErrors) && withdrawalFormik.errors.amount_bz ? (
                      <p className="text-[11px] text-red-300">{withdrawalFormik.errors.amount_bz}</p>
                    ) : Number(wallet?.minimum_withdrawal_bz ?? 0) > 0 ? (
                      <p className="text-[11px] text-white/40">Minimum {Number(wallet?.minimum_withdrawal_bz).toFixed(2)} BZ</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="withdrawal-gcash-mobile" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">GCash Mobile</label>
                    <div className="flex overflow-hidden rounded-sm border border-white/15 bg-black/30 focus-within:border-bleyd-accent/50">
                      <span className="inline-flex items-center border-r border-white/10 bg-white/5 px-3 text-sm font-semibold text-white/75">
                        +63
                      </span>
                      <input
                        id="withdrawal-gcash-mobile"
                        name="gcash_mobile_number"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={withdrawalFormik.values.gcash_mobile_number}
                        onChange={(e) => withdrawalFormik.setFieldValue(
                          'gcash_mobile_number',
                          normalizePhMobileLocal(e.target.value),
                        )}
                        onBlur={withdrawalFormik.handleBlur}
                        placeholder="9XXXXXXXXX"
                        maxLength={10}
                        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none"
                      />
                    </div>
                    <p className="text-[11px] text-white/45">Use format +639XXXXXXXXX.</p>
                    {(withdrawalFormik.touched.gcash_mobile_number || showWithdrawalErrors) && withdrawalFormik.errors.gcash_mobile_number ? (
                      <p className="text-[11px] text-red-300">{withdrawalFormik.errors.gcash_mobile_number}</p>
                    ) : null}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="withdrawal-gcash-name" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">GCash Account Name</label>
                  <input
                    id="withdrawal-gcash-name"
                    name="gcash_account_name"
                    value={withdrawalFormik.values.gcash_account_name}
                    onChange={withdrawalFormik.handleChange}
                    onBlur={withdrawalFormik.handleBlur}
                    aria-invalid={withdrawalFormik.touched.gcash_account_name && withdrawalFormik.errors.gcash_account_name ? 'true' : 'false'}
                    className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
                  />
                  {(withdrawalFormik.touched.gcash_account_name || showWithdrawalErrors) && withdrawalFormik.errors.gcash_account_name ? (
                    <p className="text-[11px] text-red-300">{withdrawalFormik.errors.gcash_account_name}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="withdrawal-notes" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Notes</label>
                  <textarea
                    id="withdrawal-notes"
                    name="user_notes"
                    rows={3}
                    value={withdrawalFormik.values.user_notes}
                    onChange={withdrawalFormik.handleChange}
                    onBlur={withdrawalFormik.handleBlur}
                    className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
                  />
                </div>
                {withdrawalNetPreview ? (
                  <div className="grid gap-1 rounded-sm border border-white/10 bg-white/5 p-3 text-xs text-white/70">
                    <div className="flex items-center justify-between">
                      <span className="text-white/45">Processing fee ({withdrawalFeeRatePercent.toFixed(2)}%)</span>
                      <span>-{withdrawalNetPreview.fee} BZ</span>
                    </div>
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>You&apos;ll receive</span>
                      <span>{withdrawalNetPreview.net} BZ</span>
                    </div>
                  </div>
                ) : null}
                <button
                  type="submit"
                  disabled={withdrawalFormik.isSubmitting}
                  className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-wait disabled:opacity-60"
                >
                  {withdrawalFormik.isSubmitting ? 'Submitting...' : 'Submit Withdrawal'}
                </button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-white/8">
              <div className="flex items-center gap-2">
                <History className="size-4 text-bleyd-accent" aria-hidden="true" />
                <CardTitle>Withdrawal Requests</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              <CardInset className="p-0">
                {withdrawals.length === 0 ? (
                  <div className="px-4 py-5 text-sm text-white/60">No withdrawal requests yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-white/8">
                      <thead>
                        <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                          <th className="px-3 py-2.5">Amount</th>
                          <th className="px-3 py-2.5">Net</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Submitted</th>
                          <th className="px-3 py-2.5 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {withdrawals.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-3 text-sm text-white">{item.amount_bz} BZ</td>
                            <td className="px-3 py-3 text-sm text-white/75">{item.net_bz} BZ</td>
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
                              <div className="flex justify-end">
                                {item.status === 'approved' ? (
                                  <button type="button" onClick={() => setReceiptTarget(item)} className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent">
                                    <FileText className="size-3.5" aria-hidden="true" />
                                    Receipt
                                  </button>
                                ) : item.status === 'rejected' ? (
                                  <button type="button" onClick={() => setReasonTarget(item)} className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-white/12 bg-white/5 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/70">
                                    <FileText className="size-3.5" aria-hidden="true" />
                                    Reason
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardInset>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-3 lg:grid-cols-1">
          <Card>
            <CardHeader className="border-b border-white/8"><CardTitle>Transactions</CardTitle></CardHeader>
            <CardContent className="pt-3">
              <CardInset className="p-0">
                {transactions.length === 0 ? (
                  <div className="px-4 py-5 text-sm text-white/60">No wallet transactions yet.</div>
                ) : (
                  <div className="divide-y divide-white/6">
                    {paginatedTransactions.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm text-white">{item.description ?? formatWalletTransactionCategory(item.category)}</p>
                          {item.actor_kind === 'child' && item.actor_name ? (
                            <p className="text-[11px] text-bleyd-accent/80">
                              {item.actor_name}
                              {item.funding_account_name ? ` · funded by ${item.funding_account_name}` : ''}
                            </p>
                          ) : null}
                          <p className="text-xs text-white/45">{item.reference}</p>
                          <p className="text-xs text-white/55">{formatDateTime(item.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <p className={cn('text-sm font-semibold', item.type === 'credit' ? 'text-bleyd-accent' : 'text-[#f2b36f]')}>
                            {item.type === 'credit' ? '+' : '-'}{item.amount_bz} BZ
                          </p>
                          <button
                            type="button"
                            onClick={() => setTransactionReceiptTarget(item)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-white/12 bg-white/5 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/70"
                          >
                            <FileText className="size-3.5" aria-hidden="true" />
                            Receipt
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {transactions.length > HISTORY_PAGE_SIZE ? (
                  <div className="flex items-center justify-between gap-3 border-t border-white/6 px-4 py-3 text-xs text-white/55">
                    <span>Page {transactionPage} of {transactionPageCount}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={transactionPage <= 1}
                        onClick={() => setTransactionPage((current) => Math.max(1, current - 1))}
                        className="inline-flex h-8 items-center rounded-sm border border-white/12 px-3 font-semibold uppercase tracking-[0.08em] text-white/70 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={transactionPage >= transactionPageCount}
                        onClick={() => setTransactionPage((current) => Math.min(transactionPageCount, current + 1))}
                        className="inline-flex h-8 items-center rounded-sm border border-white/12 px-3 font-semibold uppercase tracking-[0.08em] text-white/70 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                ) : null}
              </CardInset>
            </CardContent>
          </Card>
        </section>
        <Dialog open={receiptTarget !== null} onOpenChange={(open) => !open && setReceiptTarget(null)}>
          <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Withdrawal Receipt</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
            <CardInset className="bg-white/5">
              <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Net Payout</p>
              <div className="mt-1">
                <BleydzAmount
                  value={receiptTarget?.net_bz ?? '0.00'}
                  className="font-display text-xl text-bleyd-accent"
                  valueClassName="leading-none"
                  iconClassName="size-4"
                  suffixClassName="tracking-[0.14em]"
                />
              </div>
            </CardInset>
              <CardInset className="bg-white/5">
                <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Processed</p>
                <p className="mt-1 text-sm text-white/80">{formatDateTime(receiptTarget?.processed_at)}</p>
              </CardInset>
            </div>
            <div className="grid gap-2 rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/75">
              <p><span className="text-white/45">Sent by:</span> {receiptTarget?.payout_sender_name ?? 'N/A'}</p>
              <p><span className="text-white/45">Sender mobile:</span> {receiptTarget?.payout_sender_mobile ?? 'N/A'}</p>
              <p><span className="text-white/45">Reference:</span> {receiptTarget?.payout_reference ?? 'N/A'}</p>
            </div>
            {isLoadingReceiptImage ? (
              <p className="rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/60">Loading receipt image...</p>
            ) : receiptImageError ? (
              <p className="rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/60">{receiptImageError}</p>
            ) : receiptImageUrl ? (
              <div className="overflow-hidden rounded-sm border border-white/10 bg-black/40">
                <img src={receiptImageUrl} alt="GCash payout receipt" className="max-h-[55vh] w-full object-contain" />
              </div>
            ) : (
              <p className="rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/60">Receipt image is not available.</p>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={reasonTarget !== null} onOpenChange={(open) => !open && setReasonTarget(null)}>
          <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Rejection Reason</DialogTitle>
            </DialogHeader>
            <div className="rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/75">
              {reasonTarget?.rejection_reason ?? reasonTarget?.admin_notes ?? 'No reason was provided.'}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={transactionReceiptTarget !== null} onOpenChange={(open) => !open && setTransactionReceiptTarget(null)}>
          <DialogContent className="border-white/10 bg-[#050909] text-white sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Wallet Transaction Receipt</DialogTitle>
            </DialogHeader>
            {transactionReceiptTarget ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <CardInset className="bg-white/5">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Transaction</p>
                    <p className="mt-1 font-display text-xl text-bleyd-accent">{formatWalletTransactionCategory(transactionReceiptTarget.category)}</p>
                    {transactionReceiptTarget.description ? (
                      <p className="mt-1 text-xs text-white/60">{transactionReceiptTarget.description}</p>
                    ) : null}
                  </CardInset>
                  <CardInset className="bg-white/5">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Reference</p>
                    <p className="mt-1 text-sm text-white/80">{transactionReceiptTarget.reference}</p>
                  </CardInset>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <CardInset className="bg-white/5">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Amount</p>
                    <div className="mt-1">
                      <BleydzAmount
                        value={`${transactionReceiptTarget.type === 'credit' ? '+' : '-'}${transactionReceiptTarget.amount_bz}`}
                        className={cn(
                          'font-display text-xl',
                          transactionReceiptTarget.type === 'credit' ? 'text-bleyd-accent' : 'text-[#f2b36f]',
                        )}
                        valueClassName="leading-none"
                        iconClassName="size-4"
                        suffixClassName="tracking-[0.14em]"
                      />
                    </div>
                  </CardInset>
                  <CardInset className="bg-white/5">
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/45">Date</p>
                    <p className="mt-1 text-sm text-white/80">{formatDateTime(transactionReceiptTarget.created_at)}</p>
                  </CardInset>
                </div>
                <div className="grid gap-2 rounded-sm border border-white/10 bg-white/5 p-3 text-sm text-white/75">
                  {transactionReceiptTarget.tournament ? (
                    <p><span className="text-white/45">Tournament:</span> {transactionReceiptTarget.tournament.title}</p>
                  ) : null}
                  <p><span className="text-white/45">Before:</span> {transactionReceiptTarget.balance_before_bz} BZ</p>
                  <p><span className="text-white/45">After:</span> {transactionReceiptTarget.balance_after_bz} BZ</p>
                  <p><span className="text-white/45">Notes:</span> {transactionReceiptTarget.notes ?? 'N/A'}</p>
                </div>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

      </main>
    </AuthenticatedPageShell>
  )
}

export default WalletPage
