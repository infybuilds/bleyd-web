import type { PropsWithChildren } from 'react'

import { SiteFooter } from './SiteFooter'

type MainLayoutProps = PropsWithChildren

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div>
      {children}
      <div className="mx-auto w-full max-w-[1600px] px-2 pb-3 sm:px-3 sm:pb-4">
        <SiteFooter />
      </div>
    </div>
  )
}
