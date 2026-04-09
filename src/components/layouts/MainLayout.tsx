import type { PropsWithChildren } from 'react'

import { SiteFooter } from './SiteFooter'

type MainLayoutProps = PropsWithChildren

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="overflow-x-hidden">
      {children}
      <div className="bleyd-page-shell bleyd-page-shell--footer">
        <SiteFooter />
      </div>
    </div>
  )
}
