import { useEffect, useState } from 'react'
import { Heart, Plus, Pencil, Trash2 } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import {
  fetchSponsors,
  createSponsor,
  updateSponsor,
  deleteSponsor,
  type SponsorItem,
} from '../../features/admin/services/sponsorService'
import { cn } from '../../utils/cn'

function formatDateTime(value?: string | null) {
  if (!value) return 'N/A'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(parsed)
}

type FormState = {
  name: string
  description: string
  status: 'active' | 'inactive'
  picture: File | null
}

const emptyForm: FormState = {
  name: '',
  description: '',
  status: 'active',
  picture: null,
}

export function AdminSponsorsPage() {
  const [sponsors, setSponsors] = useState<SponsorItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<SponsorItem | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function loadSponsors() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const response = await fetchSponsors()
      setSponsors(response.data)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load sponsors.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadSponsors() }, [])

  function openCreateDialog() {
    setEditingItem(null)
    setForm(emptyForm)
    setFormError(null)
    setDialogOpen(true)
  }

  function openEditDialog(item: SponsorItem) {
    setEditingItem(item)
    setForm({
      name: item.name,
      description: item.description,
      status: item.status,
      picture: null,
    })
    setFormError(null)
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (isSubmitting) return
    if (!form.name.trim() || !form.description.trim()) {
      setFormError('Name and description are required.')
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    try {
      const formData = new FormData()
      formData.append('name', form.name)
      formData.append('description', form.description)
      formData.append('status', form.status)
      if (form.picture) formData.append('picture', form.picture)

      if (editingItem) {
        await updateSponsor(editingItem.id, formData)
        setFeedbackMessage('Sponsor updated.')
      } else {
        await createSponsor(formData)
        setFeedbackMessage('Sponsor created.')
      }

      setDialogOpen(false)
      void loadSponsors()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save sponsor.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(item: SponsorItem) {
    if (!window.confirm(`Delete "${item.name}"?`)) return
    try {
      await deleteSponsor(item.id)
      setFeedbackMessage('Sponsor deleted.')
      void loadSponsors()
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to delete sponsor.')
    }
  }

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Heart className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle className="text-sm sm:text-base">Sponsors</CardTitle>
            </div>
            <button type="button" onClick={openCreateDialog} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70">
              <Plus className="size-3.5" aria-hidden="true" />
              New Sponsor
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-3">
          {feedbackMessage ? (
            <p className={cn('text-xs', feedbackMessage.toLowerCase().includes('unable') ? 'text-[#f2b36f]' : 'text-bleyd-accent')}>
              {feedbackMessage}
            </p>
          ) : null}

          <CardInset className="border-white/10 bg-black/25 p-0">
            {isLoading ? (
              <div className="px-4 py-5 text-sm text-white/72">Loading sponsors...</div>
            ) : errorMessage ? (
              <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
            ) : sponsors.length === 0 ? (
              <div className="px-4 py-5 text-sm text-white/66">No sponsors yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/8">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                      <th className="px-3 py-2.5 sm:px-4">Logo</th>
                      <th className="px-3 py-2.5 sm:px-4">Name</th>
                      <th className="px-3 py-2.5 sm:px-4">Status</th>
                      <th className="px-3 py-2.5 sm:px-4">Created</th>
                      <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {sponsors.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-3 sm:px-4">
                          {item.picture_url ? (
                            <img src={item.picture_url} alt={item.name} className="size-10 rounded-sm border border-white/10 object-cover" />
                          ) : (
                            <div className="flex size-10 items-center justify-center rounded-sm border border-white/10 bg-black/30 text-white/30">
                              <Heart className="size-4" />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-sm text-white/90 sm:px-4">
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <p className="mt-0.5 line-clamp-1 text-xs text-white/50">{item.description}</p>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-sm sm:px-4">
                          <Badge tone={item.status === 'active' ? 'accent' : 'muted'}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {formatDateTime(item.created_at)}
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button type="button" onClick={() => openEditDialog(item)} className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent transition hover:border-bleyd-accent/60 hover:bg-bleyd-accent/20" aria-label="Edit">
                              <Pencil className="size-3.5" aria-hidden="true" />
                            </button>
                            <button type="button" onClick={() => void handleDelete(item)} className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20" aria-label="Delete">
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardInset>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open && !isSubmitting) setDialogOpen(false) }}>
        <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {editingItem ? 'Edit Sponsor' : 'New Sponsor'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Name *</label>
              <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" placeholder="Sponsor name" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Description *</label>
              <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" placeholder="About this sponsor..." />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Status</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Logo</label>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setForm((f) => ({ ...f, picture: e.target.files?.[0] ?? null }))} className="w-full text-sm text-white/70 file:mr-3 file:rounded-sm file:border file:border-white/15 file:bg-black/30 file:px-3 file:py-1.5 file:text-xs file:text-white/70" />
            </div>
          </div>

          {formError ? <p className="text-xs text-[#f2b36f]">{formError}</p> : null}

          <DialogFooter>
            <button type="button" onClick={() => setDialogOpen(false)} disabled={isSubmitting} className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60">
              Cancel
            </button>
            <button type="button" onClick={() => void handleSubmit()} disabled={isSubmitting} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Saving...' : editingItem ? 'Update' : 'Create'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
