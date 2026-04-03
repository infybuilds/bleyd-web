import { useCallback, useEffect, useState } from 'react'

import { Loader2, Plus, Sparkles, Users } from 'lucide-react'

import { SiteNavbar } from '../components/layouts/SiteNavbar'
import { MainLayout } from '../components/layouts/MainLayout'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import { ChildProfileCard } from '../features/parent/components/ChildProfileCard'
import { ChildProfileDialog } from '../features/parent/components/ChildProfileDialog'
import { AdditionalChildSlotRequestDialog } from '../features/parent/components/AdditionalChildSlotRequestDialog'
import {
  createChildProfile,
  fetchChildren,
  removeChildProfile,
  requestAdditionalChildSlot,
  updateChildProfile,
} from '../features/parent/services/parentService'
import { refreshAuthProfile } from '../features/auth/services/authService'
import type {
  ManagedChildProfile,
  ManagedChildProfilesMeta,
  SaveChildProfilePayload,
} from '../features/parent/types/parent'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { syncProfileSuccess } from '../store/slices/authSlice'
import { cn } from '../utils/cn'

export function ParentDashboardPage() {
  const dispatch = useAppDispatch()
  const { displayName, capabilities } = useAppSelector((state) => state.auth)

  const [children, setChildren] = useState<ManagedChildProfile[]>([])
  const [meta, setMeta] = useState<ManagedChildProfilesMeta>({
    count: 0,
    limit: capabilities.child_profile_slot_limit || 1,
    remaining: capabilities.child_profile_slot_limit || 1,
  })
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ tone: 'accent' | 'warning'; message: string } | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [isAdditionalSlotRequestDialogOpen, setIsAdditionalSlotRequestDialogOpen] = useState(false)
  const [activeChild, setActiveChild] = useState<ManagedChildProfile | null>(null)

  const loadChildren = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetchChildren()
      setChildren(response.data)
      setMeta(response.meta)
    } catch (err) {
      setFeedback({
        tone: 'warning',
        message: err instanceof Error ? err.message : 'Unable to load child profiles.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadChildren()
  }, [loadChildren])

  const effectiveSlotLimit = meta.limit > 0 ? meta.limit : (capabilities.child_profile_slot_limit || 1)
  const isAtLimit = meta.count >= effectiveSlotLimit && meta.remaining <= 0
  const dialogMode = activeChild ? 'edit' : 'create'
  const canRequestAdditionalChildSlot = capabilities.can_request_additional_child_slot
  const hasPendingAdditionalChildSlotRequest = capabilities.has_pending_additional_child_slot_request

  async function syncAuthProfiles() {
    try {
      const refreshedProfile = await refreshAuthProfile()
      dispatch(syncProfileSuccess({
        account: refreshedProfile.account,
        activeProfile: refreshedProfile.active_profile,
        profiles: refreshedProfile.profiles,
        user: refreshedProfile.user,
      }))
    } catch {
      // Keep local child profile state even if the auth switcher payload fails to refresh.
    }
  }

  function handleOpenCreateDialog() {
    if (isAtLimit) {
      return
    }

    setActiveChild(null)
    setDialogOpen(true)
  }

  function handleOpenEditDialog(child: ManagedChildProfile) {
    setActiveChild(child)
    setDialogOpen(true)
  }

  function handleDialogOpenChange(open: boolean) {
    setDialogOpen(open)

    if (!open) {
      setActiveChild(null)
    }
  }

  async function handleSaveChildProfile(payload: Partial<SaveChildProfilePayload>) {
    if (activeChild) {
      const response = await updateChildProfile(activeChild.id, payload)
      setChildren((current) =>
        current.map((child) => (child.id === response.data.id ? response.data : child)),
      )
      setFeedback({
        tone: 'accent',
        message: response.message,
      })
    } else {
      const response = await createChildProfile(payload as SaveChildProfilePayload)
      setChildren((current) => [...current, response.data])
      setMeta((current) => ({
        ...current,
        count: current.count + 1,
        remaining: Math.max(0, current.remaining - 1),
      }))
      setFeedback({
        tone: 'accent',
        message: response.message,
      })
    }

    await syncAuthProfiles()
    setDialogOpen(false)
    setActiveChild(null)
  }

  async function handleRemoveChild(child: ManagedChildProfile) {
    if (!window.confirm(`Remove ${child.blader_name} from your managed child profiles?`)) {
      return
    }

    try {
      const response = await removeChildProfile(child.id)
      setChildren((current) => current.filter((entry) => entry.id !== child.id))
      setMeta((current) => ({
        ...current,
        count: Math.max(0, current.count - 1),
        remaining: Math.min(current.limit, current.remaining + 1),
      }))
      setFeedback({
        tone: 'accent',
        message: response.message,
      })
      await syncAuthProfiles()
    } catch (err) {
      setFeedback({
        tone: 'warning',
        message: err instanceof Error ? err.message : 'Unable to remove child profile.',
      })
    }
  }

  async function handleSubmitAdditionalChildSlotRequest(payload: {
    idFrontImage: File
    idBackImage?: File | null
  }) {
    await requestAdditionalChildSlot(payload.idFrontImage, payload.idBackImage)
    await syncAuthProfiles()
    setFeedback({
      tone: 'accent',
      message: 'Additional child slot request submitted for review.',
    })
  }

  return (
    <MainLayout>
      <div className="bleyd-page-shell bleyd-page-shell--narrow min-h-screen">
        <SiteNavbar />

        <section className="mt-3 space-y-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-white/8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="accent">Parent Dashboard</Badge>
                    <Badge tone="muted">{displayName ?? 'Parent Account'}</Badge>
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-base sm:text-lg">Managed Child Profiles</CardTitle>
                    <p className="max-w-2xl text-sm text-white/60">
                      Manage child profiles under your parent account. Your current reviewed slot limit is {effectiveSlotLimit}, and your own blader account stays separate.
                    </p>
                  </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row lg:self-auto">
                  {isAtLimit && canRequestAdditionalChildSlot ? (
                    <Button
                      variant="outline"
                      onClick={() => setIsAdditionalSlotRequestDialogOpen(true)}
                      className="min-w-44 self-start w-full sm:w-auto"
                    >
                      Request Additional Slot
                    </Button>
                  ) : null}
                  {isAtLimit && hasPendingAdditionalChildSlotRequest ? (
                    <Button
                      variant="muted"
                      disabled
                      className="min-w-44 self-start w-full border-[#f2b36f]/35 text-[#f2b36f] hover:bg-[#f2b36f]/10 sm:w-auto"
                    >
                      Additional Slot Pending
                    </Button>
                  ) : null}
                  <Button onClick={handleOpenCreateDialog} disabled={isAtLimit} className="min-w-40 self-start w-full sm:w-auto">
                    <Plus className="size-4" aria-hidden="true" />
                    {isAtLimit ? 'Profile Limit Reached' : 'Add Child Profile'}
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-3">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <CardInset className="border-white/10 bg-[linear-gradient(180deg,rgba(100,198,194,0.12),rgba(100,198,194,0.02))]">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Profiles Created</p>
                  <p className="mt-2 text-2xl font-semibold text-white">{meta.count}</p>
                </CardInset>
                <CardInset className="border-white/10">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Current Slot Limit</p>
                  <p className="mt-2 text-2xl font-semibold text-white">{effectiveSlotLimit}</p>
                </CardInset>
                <CardInset className="border-white/10">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Remaining Slots</p>
                  <p className={cn('mt-2 text-2xl font-semibold', isAtLimit ? 'text-amber-200' : 'text-white')}>
                    {meta.remaining}
                  </p>
                </CardInset>
                <CardInset className="border-white/10">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-white/45">Account Model</p>
                  <p className="mt-2 inline-flex items-center gap-2 text-sm text-white/75">
                    <Sparkles className="size-4 text-bleyd-accent" aria-hidden="true" />
                    Parent and child records stay separate
                  </p>
                </CardInset>
              </div>

              {isAtLimit ? (
                <CardInset className="border-white/10 bg-[linear-gradient(180deg,rgba(242,179,111,0.12),rgba(242,179,111,0.04))] px-4 py-3">
                  <p className="text-sm text-white/75">
                    {hasPendingAdditionalChildSlotRequest
                      ? 'Your additional slot request is already pending review. You can keep managing existing child profiles while waiting for the decision.'
                      : canRequestAdditionalChildSlot
                        ? 'You have used every available child-profile slot. Submit proof to request one more slot for review.'
                        : 'You have reached the current child-profile limit. Existing child profiles remain available.'}
                  </p>
                </CardInset>
              ) : null}

              {feedback ? (
                <div
                  aria-live="polite"
                  className={cn(
                    'rounded-md px-4 py-3 text-sm',
                    feedback.tone === 'accent'
                      ? 'border border-bleyd-accent/25 bg-bleyd-accent/8 text-bleyd-accent'
                      : 'border border-amber-400/25 bg-amber-300/8 text-amber-100',
                  )}
                >
                  {feedback.message}
                </div>
              ) : null}

              {loading ? (
                <CardInset aria-live="polite" className="flex min-h-64 items-center justify-center border-white/10 text-sm text-white/75">
                  <Loader2 className="size-5 animate-spin text-bleyd-accent" aria-hidden="true" />
                  <span className="ml-2">Loading child profiles…</span>
                </CardInset>
              ) : children.length === 0 ? (
                <CardInset className="border-dashed border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.03),rgba(255,255,255,0.01))] px-5 py-10 text-center sm:px-8">
                  <Users className="mx-auto size-10 text-white/22" aria-hidden="true" />
                  <h2 className="mt-4 text-lg font-semibold text-white">No child profiles yet</h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm text-white/55">
                    Start by creating a managed child profile with its own blader name, identity details,
                    and birthday. Child profiles do not need their own email or login.
                  </p>
                  <Button onClick={handleOpenCreateDialog} className="mt-5 min-w-44" disabled={isAtLimit}>
                    <Plus className="size-4" aria-hidden="true" />
                    Create First Child Profile
                  </Button>
                </CardInset>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {children.map((child) => (
                    <ChildProfileCard
                      key={child.id}
                      child={child}
                      onEdit={handleOpenEditDialog}
                      onRemove={handleRemoveChild}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <ChildProfileDialog
          open={dialogOpen}
          mode={dialogMode}
          childProfile={activeChild}
          onOpenChange={handleDialogOpenChange}
          onSubmit={handleSaveChildProfile}
        />

        <AdditionalChildSlotRequestDialog
          open={isAdditionalSlotRequestDialogOpen}
          onOpenChange={setIsAdditionalSlotRequestDialogOpen}
          onSubmit={handleSubmitAdditionalChildSlotRequest}
        />
      </div>
    </MainLayout>
  )
}

export default ParentDashboardPage
