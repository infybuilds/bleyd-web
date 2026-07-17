import axios from 'axios'

import { apiAxios } from '../../../services/http/axiosClient'
import { getApiBaseUrl } from '../../../services/http/client'
import { resolveApiErrorMessage } from '../../../utils/resolve-api-error-message'

export type WalletSummary = {
  id: number
  user_id: number
  balance_bz: string
  available_bz: string
  reserved_bz: string
  minimum_top_up_php: string
  minimum_withdrawal_bz: string
  withdrawal_fee_rate_percent: string
  currency: 'BZ'
  conversion_rate: {
    php: string
    bz: string
  }
}

export type WalletTransaction = {
  id: number
  type: 'credit' | 'debit'
  category: string
  amount_bz: string
  balance_before_bz: string
  balance_after_bz: string
  source_type: string | null
  source_id: number | null
  reference: string
  notes: string | null
  actor_name: string | null
  actor_kind: 'child' | 'user'
  funding_account_name: string | null
  counterparty_name: string | null
  tournament: { id: number; title: string } | null
  description: string | null
  created_at: string | null
}

export type WalletTopUp = {
  id: number
  user_id: number
  amount_php: string
  amount_bz: string
  status: 'pending' | 'paid' | 'failed' | 'expired' | 'cancelled'
  reference: string
  provider: string
  provider_checkout_id: string | null
  provider_payment_id: string | null
  paid_at: string | null
  checkout_url?: string | null
  created_at: string | null
  user?: {
    id: number
    blader_name?: string | null
    email?: string | null
  } | null
}

export type WalletWithdrawal = {
  id: number
  user_id: number
  amount_bz: string
  fee_rate_percent: string
  fee_bz: string
  net_bz: string
  bank_name: string
  account_name: string
  account_number: string
  user_notes: string | null
  admin_notes: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  processing_due_at: string | null
  processed_at: string | null
  is_overdue: boolean
  payout_sender_name: string | null
  payout_sender_mobile: string | null
  payout_reference: string | null
  payout_receipt_url: string | null
  rejection_reason: string | null
  reviewed_by_user_id: number | null
  reviewed_at: string | null
  created_at: string | null
  user?: {
    id: number
    blader_name?: string | null
    email?: string | null
  } | null
}

export type AdminWalletOverview = {
  wallets_total: number
  pending_withdrawals_count: number
  pending_withdrawals_bz: string
  approved_withdrawals_bz: string
  approved_withdrawals_net_bz: string
  withdrawal_fees_earned_bz: string
  paid_topups_php: string
  paid_topups_bz: string
  tournament_creation_collected_bz: string
  tournament_registration_collected_bz: string
  treasury_cash_in_php: string
  treasury_cash_out_php: string
  treasury_balance_php: string
}

export type AdminWalletTransaction = {
  id: number
  user_id: number
  actor_user_id: number | null
  type: 'credit' | 'debit'
  category: string
  amount_bz: string
  balance_before_bz: string
  balance_after_bz: string
  reference: string
  notes: string | null
  actor_name: string | null
  actor_kind: 'child' | 'user'
  funding_account_name: string | null
  counterparty_name: string | null
  tournament: { id: number; title: string } | null
  description: string | null
  created_at: string | null
}

export type AdminWalletTransactionFilters = {
  category?: string
  type?: 'credit' | 'debit'
  user_id?: number
  reference?: string
  search?: string
  from?: string
  to?: string
  per_page?: number
}

export type WalletSettings = {
  withdrawal_fee_rate_percent: string
  minimum_top_up_php: string
  tournament_creation_fee_bz: string
  minimum_withdrawal_bz: string
}

type DataEnvelope<T> = {
  data: T
}

type CollectionEnvelope<T> = {
  data: T[]
}

const DEFAULT_MINIMUM_TOP_UP_PHP = '50.00'
const DEFAULT_TOURNAMENT_CREATION_FEE_BZ = '25.00'
const DEFAULT_MINIMUM_WITHDRAWAL_BZ = '50.00'
export const WALLET_SETTINGS_UPDATED_EVENT = 'bleyd:wallet-settings-updated'
const WALLET_SETTINGS_CHANNEL_NAME = 'bleyd:wallet-settings-sync'

let cachedWalletSummary: WalletSummary | null = null
let walletSettingsBroadcastChannel: BroadcastChannel | null = null

function normalizeMinimumTopUpPhp(value: string | null | undefined) {
  const parsed = Number.parseFloat(value ?? '')
  if (Number.isNaN(parsed) || parsed <= 0) return DEFAULT_MINIMUM_TOP_UP_PHP
  return parsed.toFixed(2)
}

function normalizeMoneyDisplay(value: string | null | undefined, fallback: string) {
  const parsed = Number.parseFloat(value ?? '')
  if (Number.isNaN(parsed) || parsed < 0) return fallback
  return parsed.toFixed(2)
}

function broadcastWalletSettingsUpdated() {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(new Event(WALLET_SETTINGS_UPDATED_EVENT))

  if (typeof BroadcastChannel === 'undefined') {
    return
  }

  walletSettingsBroadcastChannel ??= new BroadcastChannel(WALLET_SETTINGS_CHANNEL_NAME)
  walletSettingsBroadcastChannel.postMessage({ type: 'wallet-settings-updated' })
}

function normalizeWalletSummary(summary: WalletSummary): WalletSummary {
  return {
    ...summary,
    minimum_top_up_php: normalizeMinimumTopUpPhp(summary.minimum_top_up_php),
    minimum_withdrawal_bz: normalizeMoneyDisplay(summary.minimum_withdrawal_bz, DEFAULT_MINIMUM_WITHDRAWAL_BZ),
  }
}

function normalizeWalletSettings(settings: WalletSettings): WalletSettings {
  return {
    ...settings,
    minimum_top_up_php: normalizeMinimumTopUpPhp(settings.minimum_top_up_php),
    tournament_creation_fee_bz: normalizeMoneyDisplay(
      settings.tournament_creation_fee_bz,
      DEFAULT_TOURNAMENT_CREATION_FEE_BZ,
    ),
    minimum_withdrawal_bz: normalizeMoneyDisplay(settings.minimum_withdrawal_bz, DEFAULT_MINIMUM_WITHDRAWAL_BZ),
  }
}

export function getCachedWalletSummary() {
  return cachedWalletSummary
}

export async function fetchWalletSummary() {
  try {
    const response = await apiAxios.get<DataEnvelope<WalletSummary>>('/wallet', {
      params: { _ts: Date.now() },
    })
    cachedWalletSummary = normalizeWalletSummary(response.data.data)
    return cachedWalletSummary
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load wallet.'))
  }
}

export async function fetchWalletTransactions() {
  try {
    const response = await apiAxios.get<CollectionEnvelope<WalletTransaction>>(
      '/wallet/transactions',
      { params: { per_page: 25 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load wallet transactions.'))
  }
}

export async function fetchWalletTopUps() {
  try {
    const response = await apiAxios.get<CollectionEnvelope<WalletTopUp>>('/wallet/top-ups', {
      params: { per_page: 25 },
    })
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load top-ups.'))
  }
}

export class WalletTopUpCheckoutError extends Error {
  readonly startNewAttempt: boolean

  constructor(message: string, startNewAttempt: boolean) {
    super(message)
    this.name = 'WalletTopUpCheckoutError'
    this.startNewAttempt = startNewAttempt
  }
}

export async function createWalletTopUpCheckout(
  payload: { amount_php: string },
  idempotencyKey: string,
) {
  try {
    const response = await apiAxios.post<DataEnvelope<WalletTopUp>>(
      '/wallet/top-ups',
      payload,
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      },
    )
    return response.data.data
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined

    throw new WalletTopUpCheckoutError(
      resolveApiErrorMessage(error, 'Unable to start PayMongo checkout.'),
      status !== undefined && status >= 400 && status < 500,
    )
  }
}

export async function fetchWalletWithdrawals() {
  try {
    const response = await apiAxios.get<CollectionEnvelope<WalletWithdrawal>>(
      '/wallet/withdrawals',
      { params: { per_page: 25 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load withdrawals.'))
  }
}

export async function fetchWalletWithdrawalReceipt(receiptUrl: string) {
  try {
    const normalizedUrl = new URL(receiptUrl, getApiBaseUrl()).toString()

    const blobResponse = await fetch(normalizedUrl, {
      credentials: 'include',
      headers: {
        Accept: 'application/json,image/*,*/*',
        'X-Requested-With': 'XMLHttpRequest',
      },
    })

    if (!blobResponse.ok) {
      throw new Error(`HTTP ${blobResponse.status}`)
    }

    return await blobResponse.blob()
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load withdrawal receipt.'))
  }
}

export async function submitWalletWithdrawal(payload: {
  amount_bz: string
  bank_name: string
  account_name: string
  account_number: string
  user_notes?: string | null
}) {
  try {
    const response = await apiAxios.post<DataEnvelope<WalletWithdrawal>>(
      '/wallet/withdrawals',
      payload,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to submit withdrawal request.'))
  }
}

export async function fetchAdminWalletOverview() {
  try {
    const response = await apiAxios.get<DataEnvelope<AdminWalletOverview>>(
      '/admin/wallet/overview',
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load wallet overview.'))
  }
}

export async function fetchAdminWalletTransactions(filters: AdminWalletTransactionFilters = {}) {
  try {
    const params: Record<string, string | number> = { per_page: filters.per_page ?? 50 }
    if (filters.category) params.category = filters.category
    if (filters.type) params.type = filters.type
    if (filters.user_id) params.user_id = filters.user_id
    if (filters.reference) params.reference = filters.reference
    if (filters.search) params.search = filters.search
    if (filters.from) params.from = filters.from
    if (filters.to) params.to = filters.to

    const response = await apiAxios.get<CollectionEnvelope<AdminWalletTransaction>>(
      '/admin/wallet/transactions',
      { params },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load wallet ledger.'))
  }
}

export async function fetchAdminWalletTopUps() {
  try {
    const response = await apiAxios.get<CollectionEnvelope<WalletTopUp>>(
      '/admin/wallet/top-ups',
      { params: { per_page: 50 } },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load top-up transactions.'))
  }
}

export async function fetchAdminWalletWithdrawals(status?: WalletWithdrawal['status'] | 'all') {
  try {
    const response = await apiAxios.get<CollectionEnvelope<WalletWithdrawal>>(
      '/admin/wallet/withdrawals',
      {
        params: {
          per_page: 50,
          ...(status && status !== 'all' ? { status } : {}),
        },
      },
    )
    return response.data.data ?? []
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load withdrawal requests.'))
  }
}

export async function approveAdminWalletWithdrawal(id: number, payload: {
  // PRD-39: sender name/mobile optional; GCash reference required.
  payout_sender_name?: string | null
  payout_sender_mobile?: string | null
  payout_reference: string
  admin_notes?: string | null
  payout_receipt: File
}) {
  try {
    const formData = new FormData()
    if (payload.payout_sender_name) {
      formData.append('payout_sender_name', payload.payout_sender_name)
    }
    if (payload.payout_sender_mobile) {
      formData.append('payout_sender_mobile', payload.payout_sender_mobile)
    }
    formData.append('payout_reference', payload.payout_reference)
    if (payload.admin_notes) {
      formData.append('admin_notes', payload.admin_notes)
    }
    formData.append('payout_receipt', payload.payout_receipt)

    const response = await apiAxios.post<DataEnvelope<WalletWithdrawal>>(
      `/admin/wallet/withdrawals/${id}/approve`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to approve withdrawal request.'))
  }
}

export async function rejectAdminWalletWithdrawal(
  id: number,
  payload: { rejection_reason: string },
) {
  try {
    const response = await apiAxios.post<DataEnvelope<WalletWithdrawal>>(
      `/admin/wallet/withdrawals/${id}/reject`,
      payload,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to reject withdrawal request.'))
  }
}

export async function fetchWalletSettings() {
  try {
    const response = await apiAxios.get<DataEnvelope<WalletSettings>>('/admin/wallet/settings', {
      params: { _ts: Date.now() },
    })
    return normalizeWalletSettings(response.data.data)
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to load wallet settings.'))
  }
}

export async function updateWalletSettings(payload: WalletSettings) {
  try {
    await apiAxios.patch<DataEnvelope<WalletSettings>>(
      '/admin/wallet/settings',
      payload,
    )
    const normalized = await fetchWalletSettings()
    if (cachedWalletSummary) {
      cachedWalletSummary = {
        ...cachedWalletSummary,
        minimum_top_up_php: normalized.minimum_top_up_php,
      }
    }
    broadcastWalletSettingsUpdated()
    return normalized
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update wallet settings.'))
  }
}

export function listenForWalletSettingsUpdates(handler: () => void) {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const eventHandler = () => {
    handler()
  }

  window.addEventListener(WALLET_SETTINGS_UPDATED_EVENT, eventHandler)

  if (typeof BroadcastChannel !== 'undefined') {
    walletSettingsBroadcastChannel ??= new BroadcastChannel(WALLET_SETTINGS_CHANNEL_NAME)
    const channelHandler = () => {
      handler()
    }
    walletSettingsBroadcastChannel.addEventListener('message', channelHandler)

    return () => {
      window.removeEventListener(WALLET_SETTINGS_UPDATED_EVENT, eventHandler)
      walletSettingsBroadcastChannel?.removeEventListener('message', channelHandler)
    }
  }

  return () => {
    window.removeEventListener(WALLET_SETTINGS_UPDATED_EVENT, eventHandler)
  }
}
