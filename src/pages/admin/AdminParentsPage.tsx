import { Fragment, useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Search, Users } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { cn } from '../../utils/cn'
import {
  fetchAdminParents,
  type AdminParent,
} from '../../features/admin/services/adminService'

function formatDate(value?: string | null) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(parsed)
}

export function AdminParentsPage() {
  const [parents, setParents] = useState<AdminParent[]>([])
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {parents.map((parent) => {
                      const isExpanded = expandedId === parent.id
                      const children = parent.children ?? []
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
                          </tr>
                          {isExpanded ? (
                            <tr className="bg-black/20">
                              <td colSpan={4} className="px-3 py-3">
                                {children.length === 0 ? (
                                  <p className="text-xs text-white/50">No children on this parent account.</p>
                                ) : (
                                  <ul className="flex flex-col gap-1.5">
                                    {children.map((child) => (
                                      <li key={child.id} className="flex items-center gap-2 text-sm text-white/75">
                                        <span className={cn('size-1.5 rounded-full', child.is_graduated ? 'bg-white/40' : 'bg-bleyd-accent')} aria-hidden="true" />
                                        <span>{child.blader_name || `Child #${child.id}`}</span>
                                        {child.is_graduated ? (
                                          <span className="text-[11px] uppercase tracking-[0.08em] text-white/40">Migrated</span>
                                        ) : null}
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
    </section>
  )
}
