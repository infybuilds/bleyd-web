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
      <div className="bleyd-page-shell flex flex-1 gap-4">
        <AdminSidebar />
        <main className="min-w-0 flex-1 overflow-y-auto pb-6">
          {children}
        </main>
      </div>
    </div>
  )
}
