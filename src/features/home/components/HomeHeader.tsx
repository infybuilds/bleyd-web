import { Link, useLocation } from 'react-router-dom'

import { Bell, Check, Loader2, Menu, Wallet } from 'lucide-react'

import bleydTextDarkMode from '../../../assets/branding/bleyd-text-dark-mode-cropped.png'
import logoOnly from '../../../assets/branding/logo-only.png'
import { BleydzAmount } from '../../../components/branding/BleydzCoin'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../../components/ui/sheet'
import { routePaths } from '../../../routes/route-paths'
import { cn } from '../../../utils/cn'
import { NotificationsPanel } from './NotificationsPanel'
import type { AuthProfileKind, AuthProfileOption } from '../../../store/slices/authSlice'
import type { HomeNotificationItem } from '../types/homepage'
import type { HomeRole } from '../types/homepage'
import {
  canBrowsePublicSiteAsSpectator,
  canShowDuelRestrictedHint,
  canShowNotificationsForRole,
  canShowPointsPanelForRole,
  isDuelEligibleRole,
  isGuestRole,
  resolveHomeHrefByRole,
} from '../policies/homeRolePolicy'

type HeaderNavItem = {
  label: string
  href: string
  matches: readonly string[]
}

function normalizeRoutePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }

  return pathname
}

function matchesHeaderRoute(pathname: string, routePath: string) {
  const normalizedPathname = normalizeRoutePath(pathname)
  const normalizedRoutePath = normalizeRoutePath(routePath)

  return (
    normalizedPathname === normalizedRoutePath ||
    normalizedPathname.startsWith(`${normalizedRoutePath}/`)
  )
}

function NavPill({
  label,
  active,
  disabled,
  href,
  mobile = false,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  href?: string
  mobile?: boolean
}) {
  const classes = cn(
    mobile
      ? 'flex h-10 w-full items-center justify-between rounded-sm border px-3 font-display text-sm font-semibold uppercase tracking-[0.1em]'
      : 'whitespace-nowrap rounded-sm border px-2.5 py-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.12em] transition',
    active
      ? 'border-bleyd-accent/40 bg-bleyd-accent/6 text-bleyd-accent'
      : 'border-transparent bg-transparent text-white/75 hover:border-white/10 hover:bg-white/5',
    disabled && 'cursor-not-allowed opacity-50',
  )

  if (href && !disabled) {
    return (
      <Link
        to={href}
        discover="none"
        prefetch="none"
        aria-current={active ? 'page' : undefined}
        className={classes}
      >
        <span>{label}</span>
        {mobile && active ? <span className="text-xs text-bleyd-accent">Current</span> : null}
      </Link>
    )
  }

  return (
    <button type="button" disabled={disabled} aria-current={active ? 'page' : undefined} className={classes}>
      <span>{label}</span>
      {mobile && disabled ? <span className="text-xs text-white/45">Soon</span> : null}
    </button>
  )
}

function formatProfileKindLabel(kind?: AuthProfileKind | null) {
  return kind === 'child' ? 'Child Profile' : 'Account Profile'
}

function ProfileSwitcherList({
  profiles,
  activeProfileId,
  onSelectProfile,
  isProfileSwitching,
  mobile = false,
}: {
  profiles: AuthProfileOption[]
  activeProfileId?: number | null
  onSelectProfile?: (profileId: number) => void
  isProfileSwitching?: boolean
  mobile?: boolean
}) {
  if (!onSelectProfile || profiles.length <= 1) {
    return null
  }

  return (
    <div className="space-y-2">
      <p className="font-display text-[11px] uppercase tracking-[0.12em] text-white/45">
        Switch Profile
      </p>
      <div className="space-y-1.5">
        {profiles.map((profile) => {
          const isActive = profile.id === activeProfileId

          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSelectProfile(profile.id)}
              disabled={isProfileSwitching || isActive}
              className={cn(
                'flex w-full items-center justify-between gap-3 rounded-sm border px-3 py-2 text-left transition',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-default',
                mobile ? 'bg-white/[0.03]' : 'bg-white/[0.04]',
                isActive
                  ? 'border-bleyd-accent/35 text-white'
                  : 'border-white/10 text-white/82 hover:border-white/20 hover:bg-white/7',
              )}
            >
              <div className="min-w-0">
                <p className="truncate font-display text-[11px] uppercase tracking-[0.1em] text-white/92">
                  {profile.blader_name}
                </p>
                <p className="text-[10px] uppercase tracking-[0.08em] text-white/42">
                  {formatProfileKindLabel(profile.kind)}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] uppercase tracking-[0.08em] text-white/55">
                {isProfileSwitching && isActive ? (
                  <>
                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    Syncing
                  </>
                ) : isActive ? (
                  <>
                    <Check className="size-3 text-bleyd-accent" aria-hidden="true" />
                    Active
                  </>
                ) : (
                  'Switch'
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

type HomeHeaderProps = {
  role: HomeRole
  displayName?: string
  points?: number
  walletBalanceBz?: string
  activeProfileId?: number | null
  activeProfileKind?: AuthProfileKind | null
  profiles?: AuthProfileOption[]
  unreadCount?: number
  notifications?: HomeNotificationItem[]
  notificationsLoading?: boolean
  notificationsErrorMessage?: string
  isStartDuelLoading?: boolean
  startDuelDisabledReason?: string
  duelFeedbackMessage?: string | null
  duelFeedbackTone?: 'accent' | 'warning' | 'muted'
  showDuelHistoryLink?: boolean
  showParentDashboardLink?: boolean
  showParentRequestReviewLink?: boolean
  showAdminDashboardLink?: boolean
  showStartDuel?: boolean
  onStartDuel: () => void
  onSelectProfile?: (profileId: number) => void
  onLogout?: () => void
  isProfileSwitching?: boolean
  isLogoutLoading?: boolean
  onNotificationsOpenChange?: (open: boolean) => void
  onMarkNotificationRead: (id: string) => void
  onMarkAllNotificationsRead: () => void
}

export function HomeHeader({
  role,
  displayName,
  points,
  walletBalanceBz,
  activeProfileId = null,
  activeProfileKind = null,
  profiles = [],
  unreadCount = 0,
  notifications = [],
  notificationsLoading = false,
  notificationsErrorMessage,
  isStartDuelLoading = false,
  startDuelDisabledReason,
  duelFeedbackMessage,
  duelFeedbackTone = 'muted',
  showDuelHistoryLink = false,
  showParentDashboardLink = false,
  showParentRequestReviewLink = false,
  showAdminDashboardLink = false,
  showStartDuel = true,
  onStartDuel,
  onSelectProfile,
  onLogout,
  isProfileSwitching = false,
  isLogoutLoading = false,
  onNotificationsOpenChange,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}: HomeHeaderProps) {
  const location = useLocation()
  const canShowPoints = canShowPointsPanelForRole(role) && typeof points === 'number'
  const isStartDuelRoleEligible = isDuelEligibleRole(role)
  const shouldShowNotifications = canShowNotificationsForRole(role)
  const ctaDisabled = Boolean(startDuelDisabledReason) || isStartDuelLoading
  const homeHref = resolveHomeHrefByRole(role)
  const baseNavItems: readonly HeaderNavItem[] = isGuestRole(role)
    ? []
    : canBrowsePublicSiteAsSpectator(role)
      ? ([
          {
            label: 'Home',
            href: routePaths.home,
            matches: [routePaths.home],
          },
          {
            label: 'Rankings',
            href: routePaths.rankings,
            matches: [routePaths.rankings, routePaths.ranking],
          },
          {
            label: 'Tournaments',
            href: routePaths.tournaments,
            matches: [routePaths.tournaments, routePaths.events],
          },
        ] as const)
      : ([
          {
            label: 'Home',
            href: routePaths.dashboard,
            matches: [routePaths.dashboard, routePaths.app],
          },
          {
            label: 'Rankings',
            href: routePaths.rankings,
            matches: [routePaths.rankings, routePaths.ranking],
          },
          {
            label: 'Tournaments',
            href: routePaths.tournaments,
            matches: [routePaths.tournaments, routePaths.events],
          },
        ] as const)
  const managementNavItems: HeaderNavItem[] = []

  if (showParentRequestReviewLink) {
    managementNavItems.push({
      label: 'Parent Requests',
      href: routePaths.parentRequests,
      matches: [routePaths.parentRequests],
    })
  }

  if (showAdminDashboardLink) {
    managementNavItems.push({
      label: 'Admin',
      href: routePaths.admin,
      matches: [routePaths.admin],
    })
  }
  const normalizedNavItems = [...baseNavItems, ...managementNavItems].map((item) => ({
    ...item,
    active: item.matches.some((match) => matchesHeaderRoute(location.pathname, match)),
    disabled: false,
  }))

  return (
    <header className="rounded-md border border-bleyd-accent/25 bg-black/80 px-2 py-2 sm:px-3">
      <div className="flex flex-wrap items-start gap-2.5 sm:flex-nowrap sm:items-center sm:gap-3">
        <Link to={homeHref} className="min-w-0 shrink-0">
          <img
            src={bleydTextDarkMode}
            alt="Bleyd"
            width={230}
            height={58}
            className="h-8 w-auto max-w-[140px] object-contain sm:h-10 sm:max-w-[180px] md:h-12 md:max-w-[230px]"
          />
        </Link>

        {normalizedNavItems.length > 0 ? (
          <nav aria-label="Primary" className="hidden min-w-0 md:block md:flex-1">
            <ul className="flex flex-wrap items-center justify-center gap-1.5">
              {normalizedNavItems.map((item) => (
                <li key={item.label}>
                  <NavPill
                    label={item.label}
                    active={item.active}
                    disabled={item.disabled}
                    href={item.href}
                  />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <div className="ml-auto flex shrink-0 items-center justify-end gap-2 self-center sm:self-auto">
          <Sheet
            onOpenChange={(open) => {
              if (!open || !shouldShowNotifications) {
                return
              }

              onNotificationsOpenChange?.(open)
            }}
          >
            <SheetTrigger asChild>
              <button
                type="button"
                className="inline-flex size-10 items-center justify-center rounded-sm border border-white/10 bg-white/5 text-white/70 transition hover:border-bleyd-accent/50 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 md:hidden"
                aria-label="Open navigation"
              >
                <Menu className="size-4" />
              </button>
            </SheetTrigger>
              <SheetContent
                side="left"
                className="overscroll-y-contain border-r border-white/10 bg-black p-0 text-white"
              >
              <SheetHeader className="border-b border-white/10 pb-3">
                <SheetTitle className="font-display text-sm uppercase tracking-[0.14em] text-bleyd-accent">
                  Menu
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Primary navigation, notifications, and account actions.
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-4 overflow-y-auto p-4">
                {normalizedNavItems.length > 0 ? (
                  <div className="space-y-2">
                    {normalizedNavItems.map((item) => (
                      <div key={`mobile-${item.label}`}>
                        {!item.disabled ? (
                          <SheetClose asChild>
                            <div>
                              <NavPill
                                label={item.label}
                                active={item.active}
                                disabled={item.disabled}
                                href={item.href}
                                mobile
                              />
                            </div>
                          </SheetClose>
                        ) : (
                          <NavPill
                            label={item.label}
                            active={item.active}
                            disabled={item.disabled}
                            mobile
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {isGuestRole(role) ? (
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <SheetClose asChild>
                      <Link
                        to={routePaths.login}
                        className="inline-flex h-10 w-full items-center justify-center rounded-sm border border-white/15 bg-white/5 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white/90"
                      >
                        Login
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to={routePaths.signup}
                        className="inline-flex h-10 w-full items-center justify-center rounded-sm border border-bleyd-accent/40 bg-bleyd-accent/10 font-display text-sm font-semibold uppercase tracking-[0.1em] text-bleyd-accent"
                      >
                        Sign Up
                      </Link>
                    </SheetClose>
                  </div>
                ) : (
                  <div className="space-y-2 border-t border-white/10 pt-4">
                    <div className="flex items-center gap-2 rounded-sm border border-white/10 bg-white/5 px-3 py-2">
                      <img src={logoOnly} alt="Bleyd" className="size-7 shrink-0 object-contain" />
                      <div className="min-w-0">
                        <p className="truncate font-display text-xs font-semibold uppercase tracking-[0.08em] text-white/90">
                          {displayName ?? 'User'}
                        </p>
                        <p className="text-[11px] uppercase tracking-[0.08em] text-white/45">
                          {formatProfileKindLabel(activeProfileKind)} · {role}
                        </p>
                      </div>
                    </div>
                    <ProfileSwitcherList
                      profiles={profiles}
                      activeProfileId={activeProfileId}
                      onSelectProfile={onSelectProfile}
                      isProfileSwitching={isProfileSwitching}
                      mobile
                    />
                    {walletBalanceBz !== undefined ? (
                      <SheetClose asChild>
                        <Link
                          to={routePaths.wallet}
                          aria-label={`Wallet balance ${walletBalanceBz} BZ`}
                          className="inline-flex h-10 w-full items-center justify-between rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/6 px-3 font-display text-sm font-semibold uppercase tracking-[0.1em] text-bleyd-accent"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Wallet className="size-4 shrink-0" aria-hidden="true" />
                            Wallet
                          </span>
                          <BleydzAmount
                            value={walletBalanceBz}
                            valueClassName="leading-none"
                            iconClassName="size-3.5"
                            suffixClassName="tracking-[0.14em]"
                          />
                        </Link>
                      </SheetClose>
                    ) : null}
                    <SheetClose asChild>
                      <Link
                        to={routePaths.profile}
                        className="inline-flex h-10 w-full items-center rounded-sm border border-white/10 bg-white/5 px-3 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white/85"
                      >
                        Profile
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link
                        to={routePaths.myReports}
                        className="inline-flex h-10 w-full items-center rounded-sm border border-white/10 bg-white/5 px-3 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white/85"
                      >
                        My Reports
                      </Link>
                    </SheetClose>
                    {showDuelHistoryLink ? (
                      <SheetClose asChild>
                        <Link
                          to={routePaths.duelHistory}
                          className="inline-flex h-10 w-full items-center rounded-sm border border-white/10 bg-white/5 px-3 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white/85"
                        >
                          Duel History
                        </Link>
                      </SheetClose>
                    ) : null}
                    {showParentDashboardLink ? (
                      <SheetClose asChild>
                        <Link
                          to={routePaths.parentDashboard}
                          className="inline-flex h-10 w-full items-center rounded-sm border border-white/10 bg-white/5 px-3 font-display text-sm font-semibold uppercase tracking-[0.1em] text-white/85"
                        >
                          Parent Dashboard
                        </Link>
                      </SheetClose>
                    ) : null}
                    {shouldShowNotifications ? (
                      <div className="space-y-2 rounded-sm border border-white/10 bg-white/[0.03] p-2.5">
                        <div className="flex items-center justify-between">
                          <p className="font-display text-[11px] uppercase tracking-[0.12em] text-white/75">
                            Notifications
                          </p>
                          {unreadCount > 0 ? (
                            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-bleyd-accent px-1.5 text-[10px] font-bold text-black">
                              {unreadCount > 9 ? '9+' : unreadCount}
                            </span>
                          ) : null}
                        </div>
                        <NotificationsPanel
                          className="w-full"
                          items={notifications}
                          isLoading={notificationsLoading}
                          errorMessage={notificationsErrorMessage}
                          onMarkRead={onMarkNotificationRead}
                          onMarkAllRead={onMarkAllNotificationsRead}
                        />
                      </div>
                    ) : null}
                    {onLogout ? (
                      <Button
                        variant="muted"
                        size="sm"
                        onClick={onLogout}
                        disabled={isLogoutLoading}
                        className="w-full rounded-sm border-red-500/30 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-red-400 hover:bg-red-500/10"
                      >
                        {isLogoutLoading ? 'Logging out…' : 'Logout'}
                      </Button>
                    ) : null}
                  </div>
                )}
                </div>
              </SheetContent>
            </Sheet>

          {showStartDuel && isStartDuelRoleEligible ? (
            <Button
              size="sm"
              onClick={onStartDuel}
              disabled={ctaDisabled}
              title={startDuelDisabledReason}
              className="hidden h-8 rounded-sm px-4 font-display text-[10px] uppercase tracking-[0.12em] shadow-none md:inline-flex"
            >
              {isStartDuelLoading ? 'Starting…' : 'Start Duel'}
            </Button>
          ) : null}
          {canShowDuelRestrictedHint(role) ? (
            <span className="hidden text-[10px] uppercase tracking-[0.12em] text-white/30 lg:inline">
              This role cannot duel
            </span>
          ) : null}

          {walletBalanceBz !== undefined ? (
            <Link
              to={routePaths.wallet}
              aria-label={`Wallet balance ${walletBalanceBz} BZ`}
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-bleyd-accent/25 bg-bleyd-accent/6 px-2.5 text-bleyd-accent transition hover:border-bleyd-accent/55 hover:bg-bleyd-accent/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
            >
              {/* BZ coin icon (from BleydzAmount) carries the wallet meaning — a second Wallet
                  glyph here was redundant; the chip's link + aria-label keep it identifiable. */}
              <BleydzAmount
                value={walletBalanceBz}
                className="font-display text-[11px] font-semibold uppercase tracking-[0.1em]"
                valueClassName="leading-none"
                iconClassName="size-3"
                suffixClassName="tracking-[0.14em]"
              />
            </Link>
          ) : null}

          {canShowPointsPanelForRole(role) ? (
            <div
              className={cn(
                'hidden items-center gap-1.5 rounded-sm border border-bleyd-accent/20 bg-bleyd-accent/6 px-2 py-1 xl:flex',
                !canShowPoints && 'opacity-60',
              )}
            >
              <span className="text-[9px] uppercase tracking-[0.14em] text-white/60">
                PTS
              </span>
              <span className="font-display text-sm tracking-[0.12em] text-bleyd-accent">
                {canShowPoints ? points : '--'}
              </span>
            </div>
          ) : null}

          {shouldShowNotifications ? (
            <DropdownMenu onOpenChange={onNotificationsOpenChange}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative hidden size-10 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/85 transition hover:border-bleyd-accent/50 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 md:inline-flex"
                >
                  <Bell className="size-4" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-bleyd-accent text-[9px] font-bold text-black">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={10}
                className="w-[min(92vw,34rem)] border-none bg-transparent p-0 shadow-none"
              >
                <NotificationsPanel
                  className="w-full"
                  items={notifications}
                  isLoading={notificationsLoading}
                  errorMessage={notificationsErrorMessage}
                  onMarkRead={onMarkNotificationRead}
                  onMarkAllRead={onMarkAllNotificationsRead}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {isGuestRole(role) ? (
            <div className="hidden items-center gap-1.5 md:flex">
              <Link
                to={routePaths.login}
                className="inline-flex h-8 items-center justify-center rounded-sm border border-white/15 bg-white/5 px-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-white/85 transition hover:bg-white/10"
              >
                Login
              </Link>
              <Link
                to={routePaths.signup}
                className="inline-flex h-8 items-center justify-center rounded-sm border border-bleyd-accent/35 bg-bleyd-accent/10 px-3 font-display text-[11px] font-semibold uppercase tracking-[0.1em] text-bleyd-accent transition hover:bg-bleyd-accent/14"
              >
                Sign Up
              </Link>
            </div>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="hidden size-9 items-center justify-center rounded-sm border border-white/10 bg-white/5 transition hover:border-bleyd-accent/50 hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 md:inline-flex"
                  aria-label="Account menu"
                >
                  <img src={logoOnly} alt="Bleyd" className="size-6 object-contain" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-64 border-white/10 bg-black/90 text-white backdrop-blur-sm">
                <div className="flex items-center gap-2 px-3 py-2">
                  <img src={logoOnly} alt="Bleyd" className="size-6 shrink-0 object-contain" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-white/90">
                      {displayName ?? 'User'}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.06em] text-white/45">
                      {formatProfileKindLabel(activeProfileKind)} · {role}
                    </p>
                  </div>
                </div>
                <DropdownMenuSeparator className="bg-white/10" />
                {profiles.length > 1 ? (
                  <>
                    <div className="px-3 py-2">
                      <ProfileSwitcherList
                        profiles={profiles}
                        activeProfileId={activeProfileId}
                        onSelectProfile={onSelectProfile}
                        isProfileSwitching={isProfileSwitching}
                      />
                    </div>
                    <DropdownMenuSeparator className="bg-white/10" />
                  </>
                ) : null}
                <DropdownMenuItem asChild>
                  <Link
                    to={routePaths.profile}
                    className="cursor-pointer font-display text-[11px] uppercase tracking-[0.1em] text-white/80 focus:text-white"
                  >
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    to={routePaths.myReports}
                    className="cursor-pointer font-display text-[11px] uppercase tracking-[0.1em] text-white/80 focus:text-white"
                  >
                    My Reports
                  </Link>
                </DropdownMenuItem>
                {showDuelHistoryLink ? (
                  <DropdownMenuItem asChild>
                    <Link
                      to={routePaths.duelHistory}
                      className="cursor-pointer font-display text-[11px] uppercase tracking-[0.1em] text-white/80 focus:text-white"
                    >
                      Duel History
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                {showParentDashboardLink ? (
                  <DropdownMenuItem asChild>
                    <Link
                      to={routePaths.parentDashboard}
                      className="cursor-pointer font-display text-[11px] uppercase tracking-[0.1em] text-white/80 focus:text-white"
                    >
                      Parent Dashboard
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                {onLogout ? (
                  <>
                    <DropdownMenuSeparator className="bg-white/10" />
                    <DropdownMenuItem
                      onClick={onLogout}
                      disabled={isLogoutLoading}
                      className="cursor-pointer font-display text-[11px] uppercase tracking-[0.1em] text-red-400 focus:text-red-300"
                    >
                      {isLogoutLoading ? 'Logging out…' : 'Logout'}
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {(duelFeedbackMessage || (showStartDuel && isStartDuelRoleEligible && startDuelDisabledReason)) && (
        <div className="mt-2 flex flex-col items-start gap-2 border-t border-white/10 pt-2 sm:flex-row sm:items-center">
          {duelFeedbackMessage ? (
            <Badge tone={duelFeedbackTone}>
              {duelFeedbackTone === 'warning' ? 'Notice' : 'Duel'}
            </Badge>
          ) : null}
          <p className="text-[11px] text-white/70">
            {duelFeedbackMessage ?? (showStartDuel && isStartDuelRoleEligible ? startDuelDisabledReason : null)}
          </p>
        </div>
      )}
    </header>
  )
}
