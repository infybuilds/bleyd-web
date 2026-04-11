import { useEffect, useState } from 'react'
import { Newspaper, Plus, Pencil, Trash2 } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog'
import { RichTextEditor } from '../../features/editorial/components/RichTextEditor'
import {
  fetchNewsArticles,
  createNewsArticle,
  updateNewsArticle,
  deleteNewsArticle,
  type NewsArticleItem,
} from '../../features/admin/services/newsService'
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
  summary: string
  description: string
  status: 'active' | 'inactive'
  expires_at: string
  picture: File | null
}

const emptyForm: FormState = {
  title: '',
  summary: '',
  description: '',
  status: 'active',
  expires_at: '',
  picture: null,
}

export function AdminNewsPage() {
  const [articles, setArticles] = useState<NewsArticleItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingArticle, setEditingArticle] = useState<NewsArticleItem | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function loadArticles() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const response = await fetchNewsArticles()
      setArticles(response.data)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load news.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadArticles() }, [])

  function openCreateDialog() {
    setEditingArticle(null)
    setForm(emptyForm)
    setFormError(null)
    setDialogOpen(true)
  }

  function openEditDialog(article: NewsArticleItem) {
    setEditingArticle(article)
    setForm({
      title: article.title,
      summary: article.summary,
      description: article.description ?? '',
      status: article.status,
      expires_at: article.expires_at ? article.expires_at.slice(0, 16) : '',
      picture: null,
    })
    setFormError(null)
    setDialogOpen(true)
  }

  async function handleSubmit() {
    if (isSubmitting) return
    if (!form.title.trim() || !form.summary.trim()) {
      setFormError('Title and summary are required.')
      return
    }

    setIsSubmitting(true)
    setFormError(null)

    try {
      const formData = new FormData()
      formData.append('title', form.title)
      formData.append('summary', form.summary)
      if (form.description) formData.append('description', form.description)
      formData.append('status', form.status)
      if (form.expires_at) formData.append('expires_at', form.expires_at)
      if (form.picture) formData.append('picture', form.picture)

      if (editingArticle) {
        await updateNewsArticle(editingArticle.id, formData)
        setFeedbackMessage('News article updated.')
      } else {
        await createNewsArticle(formData)
        setFeedbackMessage('News article created.')
      }

      setDialogOpen(false)
      void loadArticles()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save article.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(article: NewsArticleItem) {
    if (!window.confirm(`Delete "${article.title}"?`)) return
    try {
      await deleteNewsArticle(article.id)
      setFeedbackMessage('News article deleted.')
      void loadArticles()
    } catch (error) {
      setFeedbackMessage(error instanceof Error ? error.message : 'Unable to delete article.')
    }
  }

  return (
    <section className="rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Newspaper className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle className="text-sm sm:text-base">News Articles</CardTitle>
            </div>
            <button
              type="button"
              onClick={openCreateDialog}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              New Article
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
              <div className="px-4 py-5 text-sm text-white/72">Loading news articles…</div>
            ) : errorMessage ? (
              <div className="px-4 py-5 text-sm text-[#f2b36f]">{errorMessage}</div>
            ) : articles.length === 0 ? (
              <div className="px-4 py-5 text-sm text-white/66">No news articles yet.</div>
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
                    {articles.map((article) => (
                      <tr key={article.id}>
                        <td className="max-w-[200px] truncate px-3 py-3 text-sm text-white/90 sm:px-4">
                          {article.title}
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {article.author?.blader_name ?? 'N/A'}
                        </td>
                        <td className="px-3 py-3 text-sm sm:px-4">
                          <Badge tone={article.status === 'active' ? 'accent' : 'muted'}>
                            {article.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {article.expires_at ? formatDateTime(article.expires_at) : 'Never'}
                        </td>
                        <td className="px-3 py-3 text-sm text-white/70 sm:px-4">
                          {formatDateTime(article.created_at)}
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button type="button" onClick={() => openEditDialog(article)} className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-bleyd-accent/30 bg-bleyd-accent/10 text-bleyd-accent transition hover:border-bleyd-accent/60 hover:bg-bleyd-accent/20" aria-label="Edit">
                              <Pencil className="size-3.5" aria-hidden="true" />
                            </button>
                            <button type="button" onClick={() => void handleDelete(article)} className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 transition hover:border-red-500/60 hover:bg-red-500/20" aria-label="Delete">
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

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open && !isSubmitting) setDialogOpen(false) }}>
        <DialogContent
          className="max-h-[90vh] overflow-hidden overscroll-contain border-white/12 bg-[#0e1117] text-white sm:max-w-2xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {editingArticle ? 'Edit News Article' : 'New News Article'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto pr-1">
            <div className="space-y-1.5">
              <label htmlFor="news-title" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Title *</label>
              <input id="news-title" name="title" autoComplete="off" type="text" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" placeholder="Article title" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="news-summary" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Summary *</label>
              <textarea id="news-summary" name="summary" autoComplete="off" value={form.summary} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} rows={3} maxLength={500} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" placeholder="Short teaser shown on the homepage card…" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="news-description" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Description</label>
              <RichTextEditor
                id="news-description"
                value={form.description}
                onChange={(description) => setForm((f) => ({ ...f, description }))}
                placeholder="Full article content with headings, lists, links, and highlights…"
              />
              <p className="text-[11px] leading-5 text-white/48">
                Supports H1-H3, bold, italic, underline, highlight, bullet/numbered lists, and links. Formatting is cleaned on save.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="news-status" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Status</label>
                <select id="news-status" name="status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="news-expires-at" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Expires at</label>
                <input id="news-expires-at" name="expires_at" autoComplete="off" type="datetime-local" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} className="w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50" />
              </div>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="news-picture" className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">Picture</label>
              <input id="news-picture" name="picture" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setForm((f) => ({ ...f, picture: e.target.files?.[0] ?? null }))} className="w-full text-sm text-white/70 file:mr-3 file:rounded-sm file:border file:border-white/15 file:bg-black/30 file:px-3 file:py-1.5 file:text-xs file:text-white/70" />
            </div>
          </div>

          {formError ? <p className="text-xs text-[#f2b36f]">{formError}</p> : null}

          <DialogFooter>
            <button type="button" onClick={() => setDialogOpen(false)} disabled={isSubmitting} className="inline-flex h-9 items-center justify-center rounded-sm border border-white/20 bg-black/20 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-white transition hover:border-white/35 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-60">
              Cancel
            </button>
            <button type="button" onClick={() => void handleSubmit()} disabled={isSubmitting} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm border border-bleyd-accent/70 bg-bleyd-accent/90 px-4 text-xs font-semibold uppercase tracking-[0.1em] text-black transition hover:bg-[#7bd7d3] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Saving…' : editingArticle ? 'Update' : 'Create'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
