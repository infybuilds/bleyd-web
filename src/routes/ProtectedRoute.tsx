import type { PropsWithChildren } from 'react'
import { Navigate, useLocation } from 'react-router'

import { useAppSelector } from '../store/hooks'
import { AuthRoutePending } from './AuthRoutePending'

type ProtectedRouteProps = PropsWithChildren<{
  isAllowed: boolean
  redirectTo: string
}>

export function ProtectedRoute({
  children,
  isAllowed,
  redirectTo,
}: ProtectedRouteProps) {
  const location = useLocation()
  const isBootstrapped = useAppSelector((state) => state.auth.isBootstrapped)

  if (!isBootstrapped) {
    return <AuthRoutePending />
  }

  if (!isAllowed) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />
  }

  return <>{children}</>
}
