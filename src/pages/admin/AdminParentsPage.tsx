import { Fragment, useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, IdCard, Search, Trash2, UserMinus, UserPlus, Users } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { useRequestImagePreview } from '../../features/admin/hooks/useRequestImagePreview'
import { cn } from '../../utils/cn'
import {
  fetchAdminParents,
  migrateAdminChild,
  removeAdminChild,
  removeAdminParent,
  type AdminParent,
  type AdminParentChild,
} from '../../features/admin/services/adminService'

function formatDate(value?: string | null) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed)
}

const dangerButton =
  'inline-flex h-7 items-center gap-1 rounded-sm border border-red-500/35 bg-red-500/10 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40'
const accentButton =
  'inline-flex h-7 items-center gap-1 rounded-sm border border-bleyd-accent/40 bg-bleyd-accent/10 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent transition hover:border-bleyd-accent/70 hover:bg-bleyd-accent/20 disabled:cursor-not-allowed disabled:opacity-40'
const neutralButton =
  'inline-flex h-7 items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-white/70 transition hover:border-bleyd-accent/50 hover:text-bleyd-accent disabled:cursor-not-allowed disabled:opacity-40'

export function AdminParentsPage() {
  const [parents, setParents] = useState<AdminParent[]>([])
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [removeParentTarget, setRemoveParentTarget] = useState<AdminParent | null>(null)
  const [removeChildTarget, setRemoveChildTarget] = useState<AdminParentChild | null>(null)
  const [migrateTarget, setMigrateTarget] = useState<AdminParentChild | null>(null)
  const [migrateEmail, setMigrateEmail] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)
  const idPreview = useRequestImagePreview()

  const load = useCallback(async (term: string) => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      setParents(await fetchAdminParents(term))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load parents.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const handle = setTimeout(() => {
      void load(search)
    }, 250)
    return () => clearTimeout(handle)
  }, [load, search])

  function closeDialogs() {
    setRemoveParentTarget(null)
    setRemoveChildTarget(null)
    setMigrateTarget(null)
    setMigrateEmail('')
    setDialogError(null)
  }

  async function handleRemoveParent() {
    if (!removeParentTarget || isSubmitting) return
    setIsSubmitting(true)
    setDialogError(null)
    try {
      const updated = await removeAdminParent(removeParentTarget.id)
      const roleLabel = updated.roles?.length ? updated.roles.join(', ') : 'player'
      setFeedbackMessage(`Parent role removed from ${removeParentTarget.blader_name ?? `User #${removeParentTarget.id}`} — now ${roleLabel}.`)
      closeDialogs()
      await load(search)
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Unable to remove parent.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRemoveChild() {
    if (!removeChildTarget || isSubmitting) return
    setIsSubmitting(true)
    setDialogError(null)
    try {
      await removeAdminChild(removeChildTarget.id)
      setFeedbackMessage(`Child profile "${removeChildTarget.blader_name ?? `#${removeChildTarget.id}`}" removed.`)
      closeDialogs()
      await load(search)
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Unable to remove child profile.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleMigrateChild() {
    if (!migrateTarget || isSubmitting) return
    setIsSubmitting(true)
    setDialogError(null)
    try {
      await migrateAdminChild(migrateTarget.id, migrateEmail.trim())
      setFeedbackMessage(`Migration link sent to ${migrateEmail.trim()} for "${migrateTarget.blader_name ?? `#${migrateTarget.id}`}".`)
      closeDialogs()
      await load(search)
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Unable to migrate child profile.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
      <Card className="flex min-h-[calc(100vh-10rem)] flex-col border-white/10 bg-black/35">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle>Parent Accounts</CardTitle>
              <span className="rounded-sm border border-white/12 bg-white/5 px-1.5 py-0.5 text-[11px] font-semibold text-white/60">
                {parents.length} shown
              </span>
            </div>
            <label className="flex h-9 w-full items-center gap-2 rounded-sm border border-white/10 bg-black/20 px-3 text-white/70 sm:w-72">
              <Search className="size-4 text-bleyd-accent/80" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search parents by blader name or email"
                placeholder="Search name or email…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
              />
            </label>
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3 pt-3">
          {feedbackMessage ? (
            <p className="text-xs text-bleyd-accent">{feedbackMessage}</p>
          ) : null}
          {isLoading ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-white/72">Loading parents…</div>
          ) : errorMessage ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
          ) : parents.length === 0 ? (
            <div className="flex min-h-[24rem] items-center justify-center rounded-md border border-white/8 bg-black/20 px-4 py-5 text-sm text-white/60">
              {search.trim() ? `No parents match "${search.trim()}".` : 'No parent accounts found.'}
            </div>
          ) : (
            <CardInset className="min-h-[24rem] flex-1 p-0">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/8">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                      <th className="px-3 py-2.5">Parent</th>
                      <th className="px-3 py-2.5">Email</th>
                      <th className="px-3 py-2.5">Children</th>
                      <th className="px-3 py-2.5">Created</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {parents.map((parent) => {
                      const isExpanded = expandedId === parent.id
                      const children = parent.children ?? []
                      const activeChildren = children.filter((child) => !child.is_graduated).length
                      return (
                        <Fragment key={parent.id}>
                          <tr>
                            <td className="px-3 py-3 text-sm text-white">
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : parent.id)}
                                className="inline-flex items-center gap-1.5 text-left transition hover:text-bleyd-accent"
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? <ChevronDown className="size-3.5" aria-hidden="true" /> : <ChevronRight className="size-3.5" aria-hidden="true" />}
                                {parent.blader_name || `User #${parent.id}`}
                              </button>
                            </td>
                            <td className="px-3 py-3 text-sm text-white/65">{parent.email ?? '—'}</td>
                            <td className="px-3 py-3">
                              <Badge tone={parent.children_count > 0 ? 'accent' : 'muted'}>{parent.children_count}</Badge>
                            </td>
                            <td className="px-3 py-3 text-sm text-white/60">{formatDate(parent.created_at)}</td>
                            <td className="px-3 py-3">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                {parent.id_front_image_url ? (
                                  <button
                                    type="button"
                                    onClick={() => void idPreview.viewImage(parent.id_front_image_url as string, `${parent.blader_name ?? 'Parent'} — ID Front`)}
                                    disabled={idPreview.loadingUrl === parent.id_front_image_url}
                                    className={neutralButton}
                                  >
                                    <IdCard className="size-3.5" aria-hidden="true" />
                                    {idPreview.loadingUrl === parent.id_front_image_url ? 'Loading…' : 'ID Front'}
                                  </button>
                                ) : null}
                                {parent.id_back_image_url ? (
                                  <button
                                    type="button"
                                    onClick={() => void idPreview.viewImage(parent.id_back_image_url as string, `${parent.blader_name ?? 'Parent'} — ID Back`)}
                                    disabled={idPreview.loadingUrl === parent.id_back_image_url}
                                    className={neutralButton}
                                  >
                                    <IdCard className="size-3.5" aria-hidden="true" />
                                    {idPreview.loadingUrl === parent.id_back_image_url ? 'Loading…' : 'ID Back'}
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => { setDialogError(null); setRemoveParentTarget(parent) }}
                                  className={dangerButton}
                                  title={activeChildren > 0 ? 'Remove or migrate children first' : 'Revoke the parent role'}
                                >
                                  <UserMinus className="size-3.5" aria-hidden="true" />
                                  Remove parent
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded ? (
                            <tr className="bg-black/20">
                              <td colSpan={5} className="px-3 py-3">
                                {children.length === 0 ? (
                                  <p className="text-xs text-white/50">No children on this parent account.</p>
                                ) : (
                                  <ul className="flex flex-col gap-1.5">
                                    {children.map((child) => (
                                      <li key={child.id} className="flex flex-wrap items-center gap-2 text-sm text-white/75">
                                        <span className={cn('size-1.5 rounded-full', child.is_graduated ? 'bg-white/40' : 'bg-bleyd-accent')} aria-hidden="true" />
                                        <span>{child.blader_name || `Child #${child.id}`}</span>
                                        {child.is_graduated ? (
                                          <span className="text-[11px] uppercase tracking-[0.08em] text-white/40">Migrated</span>
                                        ) : (
                                          <span className="ml-auto flex items-center gap-1.5">
                                            <button type="button" onClick={() => { setDialogError(null); setMigrateEmail(''); setMigrateTarget(child) }} className={accentButton}>
                                              <UserPlus className="size-3.5" aria-hidden="true" />
                                              Migrate
                                            </button>
                                            <button type="button" onClick={() => { setDialogError(null); setRemoveChildTarget(child) }} className={dangerButton}>
                                              <Trash2 className="size-3.5" aria-hidden="true" />
                                              Remove
                                            </button>
                                          </span>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </CardInset>
          )}
        </CardContent>
      </Card>

      {/* Remove parent confirmation */}
      <Dialog open={removeParentTarget !== null} onOpenChange={(open) => { if (!open) closeDialogs() }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Remove parent role</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-white/75">
            This revokes the parent role from{' '}
            <span className="text-white">{removeParentTarget?.blader_name ?? `User #${removeParentTarget?.id}`}</span>,
            reverting them to their other role(s) (or a plain player). The account itself is not deleted.
            Any remaining child profiles must be removed or migrated first.
          </p>
          {dialogError ? <p className="text-xs text-[#f2b36f]">{dialogError}</p> : null}
          <DialogFooter>
            <button type="button" onClick={closeDialogs} className="inline-flex h-9 items-center rounded-sm border border-white/15 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70 transition hover:bg-white/10">Cancel</button>
            <button type="button" onClick={() => void handleRemoveParent()} disabled={isSubmitting} className="inline-flex h-9 items-center rounded-sm border border-red-500/50 bg-red-500/80 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60">
              {isSubmitting ? 'Removing…' : 'Remove parent'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove child confirmation (hard delete) */}
      <Dialog open={removeChildTarget !== null} onOpenChange={(open) => { if (!open) closeDialogs() }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Remove child profile</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-white/75">
            Permanently delete{' '}
            <span className="text-white">{removeChildTarget?.blader_name ?? `Child #${removeChildTarget?.id}`}</span>?
            This cannot be undone.
          </p>
          {dialogError ? <p className="text-xs text-[#f2b36f]">{dialogError}</p> : null}
          <DialogFooter>
            <button type="button" onClick={closeDialogs} className="inline-flex h-9 items-center rounded-sm border border-white/15 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70 transition hover:bg-white/10">Cancel</button>
            <button type="button" onClick={() => void handleRemoveChild()} disabled={isSubmitting} className="inline-flex h-9 items-center rounded-sm border border-red-500/50 bg-red-500/80 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-red-500 disabled:cursor-wait disabled:opacity-60">
              {isSubmitting ? 'Removing…' : 'Delete child'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Migrate child dialog */}
      <Dialog open={migrateTarget !== null} onOpenChange={(open) => { if (!open) closeDialogs() }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Migrate to standalone account</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-white/75">
            Send an account-upgrade link for{' '}
            <span className="text-white">{migrateTarget?.blader_name ?? `Child #${migrateTarget?.id}`}</span>.
            The recipient sets a password and gains an independent player account (must be 18+).
          </p>
          <div className="space-y-1.5">
            <label htmlFor="migrate-email" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">New account email</label>
            <input
              id="migrate-email"
              type="email"
              value={migrateEmail}
              onChange={(event) => setMigrateEmail(event.target.value)}
              placeholder="new.account@example.com"
              className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none"
            />
          </div>
          {dialogError ? <p className="text-xs text-[#f2b36f]">{dialogError}</p> : null}
          <DialogFooter>
            <button type="button" onClick={closeDialogs} className="inline-flex h-9 items-center rounded-sm border border-white/15 bg-white/5 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-white/70 transition hover:bg-white/10">Cancel</button>
            <button type="button" onClick={() => void handleMigrateChild()} disabled={isSubmitting || !migrateEmail.trim()} className="inline-flex h-9 items-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Sending…' : 'Send migration link'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PRD-03: durable ID re-review modal */}
      <Dialog open={idPreview.proofModal !== null} onOpenChange={(open) => { if (!open) idPreview.closeProofModal() }}>
        <DialogContent className="max-w-3xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{idPreview.proofModal?.label ?? 'ID Image'}</DialogTitle>
          </DialogHeader>
          {idPreview.errorMessage ? (
            <p className="text-xs text-[#f2b36f]">{idPreview.errorMessage}</p>
          ) : null}
          {idPreview.proofModal ? (
            <div className="flex items-center justify-center overflow-hidden rounded-md bg-black/40">
              <img src={idPreview.proofModal.blobUrl} alt={idPreview.proofModal.label} className="max-h-[70vh] w-auto object-contain" />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}
