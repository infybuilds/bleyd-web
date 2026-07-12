import { useCallback, useEffect, useState } from 'react'
import { ScrollText } from 'lucide-react'

import { Badge } from '../../components/ui/badge'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../../components/ui/card'
import { fetchAuditLogs, type AuditLogEntry } from '../../features/admin/services/adminService'
import { cn } from '../../utils/cn'

type LogScope = 'all' | 'admin'

function formatDateTime(value?: string | null): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function formatMetadata(metadata: AuditLogEntry['metadata']): string {
  if (!metadata || Object.keys(metadata).length === 0) {
    return '—'
  }

  return Object.entries(metadata)
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' · ')
}

export function AdminLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [scope, setScope] = useState<LogScope>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadLogs = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      setLogs(await fetchAuditLogs({ scope }))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load logs.')
    } finally {
      setIsLoading(false)
    }
  }, [scope])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="border-b border-white/8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ScrollText className="size-4 text-bleyd-accent" aria-hidden="true" />
              <CardTitle>System &amp; Admin Logs</CardTitle>
            </div>
            <div className="flex items-center gap-1.5">
              {(['all', 'admin'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setScope(value)}
                  className={cn(
                    'inline-flex h-8 items-center rounded-sm border px-3 text-[11px] font-semibold uppercase tracking-[0.1em] transition',
                    scope === value
                      ? 'border-bleyd-accent/60 bg-bleyd-accent/15 text-bleyd-accent'
                      : 'border-white/12 bg-white/5 text-white/60 hover:text-white/85',
                  )}
                >
                  {value === 'all' ? 'System Logs' : 'Admin Logs'}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-3">
          <CardInset className="p-0">
            {isLoading ? (
              <div className="px-4 py-5 text-sm text-white/60">Loading logs…</div>
            ) : errorMessage ? (
              <div className="px-4 py-5 text-sm text-red-300">{errorMessage}</div>
            ) : logs.length === 0 ? (
              <div className="px-4 py-5 text-sm text-white/60">No logs recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/8">
                  <thead>
                    <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/90">
                      <th className="px-3 py-2.5">When</th>
                      <th className="px-3 py-2.5">Actor</th>
                      <th className="px-3 py-2.5">Action</th>
                      <th className="px-3 py-2.5">Subject</th>
                      <th className="px-3 py-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="whitespace-nowrap px-3 py-3 text-sm text-white/60">{formatDateTime(log.created_at)}</td>
                        <td className="px-3 py-3 text-sm text-white">
                          <p>{log.actor_name ?? (log.actor_user_id ? `User #${log.actor_user_id}` : 'System')}</p>
                          {log.actor_role ? (
                            <Badge tone={log.is_admin_action ? 'accent' : 'muted'}>{log.actor_role}</Badge>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-sm font-medium text-white/85">{log.action}</td>
                        <td className="px-3 py-3 text-sm text-white/60">
                          {log.subject_type ? `${log.subject_type.split('\\').pop()} #${log.subject_id}` : '—'}
                        </td>
                        <td className="px-3 py-3 text-xs text-white/55">{formatMetadata(log.metadata)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardInset>
        </CardContent>
      </Card>
    </div>
  )
}

export default AdminLogsPage
