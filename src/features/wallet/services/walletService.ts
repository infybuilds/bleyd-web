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
  gcash_account_name: string
  gcash_mobile_number: string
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
  treasury_cash_in_php: string
  treasury_cash_out_php: string
  treasury_balance_php: string
}

export type WalletSettings = {
  withdrawal_fee_rate_percent: string
  minimum_top_up_php: string
}

type DataEnvelope<T> = {
  data: T
}

type CollectionEnvelope<T> = {
  data: T[]
}

const DEFAULT_MINIMUM_TOP_UP_PHP = '50.00'
export const WALLET_SETTINGS_STORAGE_KEY = 'bleyd:wallet-settings'
export const WALLET_SETTINGS_UPDATED_EVENT = 'bleyd:wallet-settings-updated'
const WALLET_SETTINGS_OVERRIDE_TTL_MS = 10_000

let cachedWalletSummary: WalletSummary | null = null
type MinimumTopUpOverride = {
  minimum_top_up_php: string
  expires_at: number
}

let pendingMinimumTopUpOverride: MinimumTopUpOverride | null = readPersistedMinimumTopUpOverride()

function readPersistedMinimumTopUpOverride(): MinimumTopUpOverride | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const rawValue = window.localStorage.getItem(WALLET_SETTINGS_STORAGE_KEY)
    if (!rawValue) {
      return null
    }

    const parsed = JSON.parse(rawValue) as Partial<MinimumTopUpOverride>
    if (!parsed.minimum_top_up_php || typeof parsed.expires_at !== 'number') {
      return null
    }

    if (parsed.expires_at <= Date.now()) {
      window.localStorage.removeItem(WALLET_SETTINGS_STORAGE_KEY)
      return null
    }

    return {
      minimum_top_up_php: normalizeMinimumTopUpPhp(parsed.minimum_top_up_php),
      expires_at: parsed.expires_at,
    }
  } catch {
    return null
  }
}

function normalizeMinimumTopUpPhp(value: string | null | undefined) {
  const parsed = Number.parseFloat(value ?? '')
  if (Number.isNaN(parsed) || parsed <= 0) return DEFAULT_MINIMUM_TOP_UP_PHP
  return parsed.toFixed(2)
}

function getActiveMinimumTopUpOverride() {
  if (!pendingMinimumTopUpOverride) {
    return null
  }

  if (pendingMinimumTopUpOverride.expires_at <= Date.now()) {
    pendingMinimumTopUpOverride = null

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(WALLET_SETTINGS_STORAGE_KEY)
    }

    return null
  }

  return pendingMinimumTopUpOverride.minimum_top_up_php
}

function normalizeWalletSummary(summary: WalletSummary): WalletSummary {
  const activeOverride = getActiveMinimumTopUpOverride()

  return {
    ...summary,
    minimum_top_up_php: normalizeMinimumTopUpPhp(activeOverride ?? summary.minimum_top_up_php),
  }
}

function normalizeWalletSettings(settings: WalletSettings): WalletSettings {
  const activeOverride = getActiveMinimumTopUpOverride()

  return {
    ...settings,
    minimum_top_up_php: normalizeMinimumTopUpPhp(activeOverride ?? settings.minimum_top_up_php),
  }
}

function cacheMinimumTopUpOverride(minimumTopUpPhp: string) {
  const normalizedMinimumTopUpPhp = normalizeMinimumTopUpPhp(minimumTopUpPhp)
  pendingMinimumTopUpOverride = {
    minimum_top_up_php: normalizedMinimumTopUpPhp,
    expires_at: Date.now() + WALLET_SETTINGS_OVERRIDE_TTL_MS,
  }

  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(WALLET_SETTINGS_STORAGE_KEY, JSON.stringify(pendingMinimumTopUpOverride))
  } catch {
    // Ignore storage failures; the API response is still the source of truth.
  }
}

function syncCachedWalletSummaryMinimumTopUp(minimumTopUpPhp: string) {
  if (!cachedWalletSummary) return

  cachedWalletSummary = {
    ...cachedWalletSummary,
    minimum_top_up_php: normalizeMinimumTopUpPhp(minimumTopUpPhp),
  }
}

function emitWalletSettingsUpdated(settings: WalletSettings) {
  if (typeof window === 'undefined') return

  window.dispatchEvent(
    new CustomEvent<WalletSettings>(WALLET_SETTINGS_UPDATED_EVENT, {
      detail: settings,
    }),
  )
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

export async function createWalletTopUpCheckout(payload: { amount_php: string }) {
  try {
    const response = await apiAxios.post<DataEnvelope<WalletTopUp>>(
      '/wallet/top-ups',
      payload,
    )
    return response.data.data
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to start PayMongo checkout.'))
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
  gcash_account_name: string
  gcash_mobile_number: string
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
  payout_sender_name: string
  payout_sender_mobile: string
  payout_reference?: string | null
  admin_notes?: string | null
  payout_receipt: File
}) {
  try {
    const formData = new FormData()
    formData.append('payout_sender_name', payload.payout_sender_name)
    formData.append('payout_sender_mobile', payload.payout_sender_mobile)
    if (payload.payout_reference) {
      formData.append('payout_reference', payload.payout_reference)
    }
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
    const response = await apiAxios.patch<DataEnvelope<WalletSettings>>(
      '/admin/wallet/settings',
      payload,
    )
    const normalized = {
      withdrawal_fee_rate_percent: String(
        response.data.data.withdrawal_fee_rate_percent ?? payload.withdrawal_fee_rate_percent,
      ),
      minimum_top_up_php: normalizeMinimumTopUpPhp(payload.minimum_top_up_php),
    }
    cacheMinimumTopUpOverride(normalized.minimum_top_up_php)
    syncCachedWalletSummaryMinimumTopUp(normalized.minimum_top_up_php)
    emitWalletSettingsUpdated(normalized)
    return normalized
  } catch (error) {
    throw new Error(resolveApiErrorMessage(error, 'Unable to update wallet settings.'))
  }
}
