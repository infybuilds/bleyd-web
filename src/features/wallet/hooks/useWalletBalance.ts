import { useEffect, useState } from 'react'

import type { AuthState } from '../../../store/slices/authSlice'
import { canAccessMemberSurface } from '../../auth/policies/authPolicy'
import { fetchWalletSummary, getCachedWalletSummary } from '../services/walletService'

export function useWalletBalance(authSession: AuthState) {
  const [walletBalanceBz, setWalletBalanceBz] = useState<string | null>(() => (
    getCachedWalletSummary()?.balance_bz ?? null
  ))

  useEffect(() => {
    let cancelled = false

    if (!canAccessMemberSurface(authSession)) {
      setWalletBalanceBz(null)
      return () => {
        cancelled = true
      }
    }

    const cachedWallet = getCachedWalletSummary()
    if (cachedWallet) {
      setWalletBalanceBz(cachedWallet.balance_bz)
    }

    fetchWalletSummary()
      .then((wallet) => {
        if (!cancelled) {
          setWalletBalanceBz(wallet.balance_bz)
        }
      })
      .catch(() => {
        if (!cancelled && !getCachedWalletSummary()) {
          setWalletBalanceBz(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [authSession.isAuthenticated, authSession.role, authSession.userId, authSession.activeProfileKind])

  return walletBalanceBz
}
