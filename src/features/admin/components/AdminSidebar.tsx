import { useState } from 'react'
import { NavLink } from 'react-router'
import {
  ClipboardList,
  AlertTriangle,
  Users,
  UserCog,
  Baby,
  Newspaper,
  Megaphone,
  Heart,
  Wallet,
  ScrollText,
  Menu,
  X,
} from 'lucide-react'

import { cn } from '../../../utils/cn'
import { routePaths } from '../../../routes/route-paths'

type NavItem = {
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
}

type NavGroup = {
  title: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    title: 'Management',
    items: [
      { label: 'Requests', to: routePaths.adminRequests, icon: ClipboardList },
      { label: 'Parent Requests', to: routePaths.adminParentRequests, icon: Users },
      { label: 'Reports', to: routePaths.adminReports, icon: AlertTriangle },
      { label: 'Logs', to: routePaths.adminLogs, icon: ScrollText },
    ],
  },
  {
    title: 'Community',
    items: [
      { label: 'Organizers', to: routePaths.adminOrganizers, icon: UserCog },
      { label: 'Players', to: routePaths.adminPlayers, icon: Users },
      { label: 'Parents', to: routePaths.adminParents, icon: Baby },
      { label: 'Wallet', to: routePaths.adminWallet, icon: Wallet },
    ],
  },
  {
    title: 'Content',
    items: [
      { label: 'News', to: routePaths.adminNews, icon: Newspaper },
      { label: 'Announcements', to: routePaths.adminAnnouncements, icon: Megaphone },
      { label: 'Sponsors', to: routePaths.adminSponsors, icon: Heart },
    ],
  },
]

function SidebarNav() {
  return (
    <nav className="flex flex-col gap-6 p-4" aria-label="Admin navigation">
      {navGroups.map((group) => (
        <div key={group.title}>
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-white/40">
            {group.title}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === routePaths.adminRequests}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium tracking-wide transition',
                      isActive
                        ? 'bg-bleyd-accent/12 text-bleyd-accent'
                        : 'text-white/65 hover:bg-white/6 hover:text-white/90',
                    )
                  }
                >
                  <item.icon className="size-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function AdminSidebar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <>
      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed bottom-4 left-4 z-40 flex size-10 items-center justify-center rounded-full border border-bleyd-accent/40 bg-black/80 text-bleyd-accent shadow-lg backdrop-blur-sm lg:hidden"
        aria-label="Open admin menu"
      >
        <Menu className="size-5" />
      </button>

      {/* Mobile overlay + drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setMobileOpen(false)
            }}
            role="button"
            tabIndex={0}
            aria-label="Close admin menu"
          />
          <aside className="relative flex h-full w-64 flex-col border-r border-white/8 bg-black/95">
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
                Admin Panel
              </p>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="text-white/50 hover:text-white/80"
                aria-label="Close menu"
              >
                <X className="size-4" />
              </button>
            </div>
            <div onClick={() => setMobileOpen(false)} onKeyDown={() => {}} role="presentation">
              <SidebarNav />
            </div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-56 shrink-0 border-r border-white/8 bg-black/30 lg:block">
        <div className="border-b border-white/8 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
            Admin Panel
          </p>
        </div>
        <SidebarNav />
      </aside>
    </>
  )
}
