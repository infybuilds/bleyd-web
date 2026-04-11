import { useEffect, useState } from 'react'
import { Megaphone, Plus, Pencil, Trash2 } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { stripRichTextToPlainText } from '../../features/editorial/utils/richText'
import { RichTextEditor } from '../../features/editorial/components/RichTextEditor'
import {
  fetchAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  type AnnouncementItem,
} from '../../features/admin/services/announcementService'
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
  title: string
  content: string
  status: 'active' | 'inactive'
  expires_at: string
}

const emptyForm: FormState = {
  title: '',
  content: '',
  status: 'active',
  expires_at: '',
}

export function AdminAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<AnnouncementItem | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function loadAnnouncements() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const response = await fetchAnnouncements()
      setAnnouncements(response.data)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load announcements.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadAnnouncements() }, [])

  function openCreateDialog() {
    setEditingItem(null)
    setForm(emptyForm)
    setFormError(null)
    setDialogOpen(true)
  }

  function openEditDialog(item: AnnouncementItem) {
    setEditingItem(item)
    setForm({
      title: item.title,
      content: item.content,
      status: item.status,
      expires_at: item.expires_at ? item.expires_at.slice(0, 16) : '',
    })
    setFormError(null)
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (isSubmitting) return
    if (!form.title.trim() || !stripRichTextToPlainText(form.content).trim()) {
      setFormError('Title and content are required.')
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    try {
      const payload = {
        title: form.title,
        content: form.content,
        status: form.status,
        expires_at: form.expires_at || null,
      }

      if (editingItem) {
        await updateAnnouncement(editingItem.id, payload)
        setFeedbackMessage('Announcement updated.')
      } else {
        await createAnnouncement(payload)
        setFeedbackMessage('Announcement created.')
      }

      setDialogOpen(false)
      void loadAnnouncements()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save announcement.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(item: AnnouncementItem) {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    try {
      await deleteAnnouncement(item.id)
      setFeedbackMessage('Announcement deleted.')
      void loadAnnouncements()
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to delete announcement.')
    }
  }

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Megaphone className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle className="text-sm sm:text-base">Announcements</CardTitle>
            </div>
            <button type="button" onClick={openCreateDialog} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70">
              <Plus className="size-3.5" aria-hidden="true" />
              New Announcement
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
              <div className="px-4 py-5 text-sm text-white/72">Loading announcements...</div>
            ) : errorMessage ? (
              <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
            ) : announcements.length === 0 ? (
              <div className="px-4 py-5 text-sm text-white/66">No announcements yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/8">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                      <th className="px-3 py-2.5 sm:px-4">Title</th>
                      <th className="px-3 py-2.5 sm:px-4">Author</th>
                      <th className="px-3 py-2.5 sm:px-4">Status</th>
                      <th className="px-3 py-2.5 sm:px-4">Expires</th>
                      <th className="px-3 py-2.5 sm:px-4">Created</th>
                      <th className="px-3 py-2.5 text-right sm:px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {announcements.map((item) => (
                      <tr key={item.id}>
                        <td className="max-w-[200px] truncate px-3 py-3 text-sm text-white/90 sm:px-4">
                          {item.title}
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {item.author?.blader_name ?? 'N/A'}
                        </td>
                        <td className="px-3 py-3 text-sm sm:px-4">
                          <Badge tone={item.status === 'active' ? 'accent' : 'muted'}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {item.expires_at ? formatDateTime(item.expires_at) : 'Never'}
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
        <DialogContent
          className="max-h-[90vh] overflow-hidden overscroll-contain border-white/12 bg-[#0e1117] text-white sm:max-w-2xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {editingItem ? 'Edit Announcement' : 'New Announcement'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto pr-1">
            <div className="space-y-1.5">
              <label htmlFor="announcement-title" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Title *</label>
              <input id="announcement-title" name="title" autoComplete="off" type="text" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" placeholder="Announcement title" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="announcement-content" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Content *</label>
              <RichTextEditor
                id="announcement-content"
                value={form.content}
                onChange={(content) => setForm((f) => ({ ...f, content }))}
                minHeightClassName="min-h-[13rem]"
                placeholder="Announcement content with headings, lists, links, and highlights…"
              />
              <p className="text-[11px] leading-5 text-white/48">
                Supports H1-H3, bold, italic, underline, highlight, bullet/numbered lists, and links. Formatting is cleaned on save.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="announcement-status" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Status</label>
                <select id="announcement-status" name="status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="announcement-expires-at" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Expires at</label>
                <input id="announcement-expires-at" name="expires_at" autoComplete="off" type="datetime-local" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" />
              </div>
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
