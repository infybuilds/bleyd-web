import type { PropsWithChildren } from 'react'

import { cn } from '../../utils/cn'
import { SiteNavbar } from './SiteNavbar'

type AuthenticatedPageShellVariant = 'default' | 'narrow' | 'loose'

type AuthenticatedPageShellProps = PropsWithChildren<{
  variant?: AuthenticatedPageShellVariant
  navbarSticky?: boolean
  allowProfileSwitching?: boolean
  className?: string
}>

export function AuthenticatedPageShell({
  children,
  variant = 'default',
  navbarSticky = false,
  allowProfileSwitching = true,
  className,
}: AuthenticatedPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <div
        className={cn(
          'bleyd-page-shell flex-1',
          variant === 'narrow' && 'bleyd-page-shell--narrow',
          variant === 'loose' && 'bleyd-page-shell--loose',
          className,
        )}
      >
        <SiteNavbar sticky={navbarSticky} allowProfileSwitching={allowProfileSwitching} />
        {children}
      </div>
    </div>
  )
}
