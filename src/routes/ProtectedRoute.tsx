import type { PropsWithChildren } from 'react'
import { Navigate, useLocation } from 'react-router'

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

  if (!isAllowed) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />
  }

  return <>{children}</>
}
