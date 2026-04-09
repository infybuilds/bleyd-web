import type { PropsWithChildren } from 'react'

import { AdminSidebar } from '../../features/admin/components/AdminSidebar'
import { SiteNavbar } from './SiteNavbar'

type AdminLayoutProps = PropsWithChildren

export function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <div className="bleyd-page-shell">
        <SiteNavbar sticky allowProfileSwitching />
      </div>
      <div className="flex flex-1">
        <AdminSidebar />
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
