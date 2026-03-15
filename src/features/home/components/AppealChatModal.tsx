import { useEffect, useRef, useState } from 'react'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../../components/ui/dialog'
import { sendAppealMessage } from '../services/appealChatService'
import { useAppealChatPolling } from '../hooks/useAppealChatPolling'
import { cn } from '../../../utils/cn'

type AppealChatModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  reportId: number | null
  currentUserId: number | null
  canSend: boolean
  token: string | null
}

export function AppealChatModal({
  open,
  onOpenChange,
  reportId,
  currentUserId,
  canSend,
  token,
}: AppealChatModalProps) {
  const activeReportId = open ? reportId : null
  const { messages, isLoading, error, refetch } = useAppealChatPolling(activeReportId, token)

  const [inputValue, setInputValue] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  // Scroll to bottom whenever messages change.
  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages])

  // Reset input/error when modal opens for a new report.
  useEffect(() => {
    if (open) {
      setInputValue('')
      setSendError(null)
    }
  }, [open, reportId])

  async function handleSend() {
    if (!reportId || !canSend || isSending || !inputValue.trim()) {
      return
    }

    const messageText = inputValue.trim()
    setIsSending(true)
    setSendError(null)

    try {
      await sendAppealMessage(reportId, token, messageText)
      setInputValue('')
      refetch()
    } catch (err: unknown) {
      setSendError(err instanceof Error ? err.message : 'Unable to send message.')
    } finally {
      setIsSending(false)
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void handleSend()
    }
  }

  const isSendDisabled = !canSend || isSending || !inputValue.trim()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby="appeal-chat-description"
        className="flex flex-col overflow-hidden rounded-sm border border-bleyd-accent/55 bg-[#010b0c] p-0 text-white shadow-[0_0_0_1px_rgba(100,198,194,0.2),0_25px_80px_rgba(0,0,0,0.75)] sm:max-w-[min(92vw,560px)]"
      >
        <DialogTitle className="sr-only">
          Appeal Chat — Report #{reportId ?? ''}
        </DialogTitle>
        <DialogDescription id="appeal-chat-description" className="sr-only">
          Appeal chat for incident report #{reportId ?? ''}. Send and receive messages regarding your appeal.
        </DialogDescription>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-bleyd-accent/25 px-6 py-4">
          <div className="flex items-center gap-3">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.1em] text-white">
              Appeal &mdash; Report #{reportId ?? '—'}
            </p>
            <Badge tone="accent">Under Review</Badge>
          </div>
        </div>

        {/* Message list */}
        <div
          ref={scrollRef}
          className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-4"
          style={{ maxHeight: '60vh', minHeight: '180px' }}
        >
          {isLoading && messages.length === 0 ? (
            <p className="text-center text-xs text-white/50">Loading messages...</p>
          ) : error ? (
            <p className="text-center text-xs text-[#f2b36f]">{error}</p>
          ) : messages.length === 0 ? (
            <p className="text-center text-xs text-white/40">
              No messages yet. Start the conversation below.
            </p>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.user_id === currentUserId
              const authorLabel =
                msg.author_user?.username ?? msg.author_user?.name ?? `User #${msg.user_id}`

              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex w-full',
                    isOwn ? 'justify-end' : 'justify-start',
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[75%] rounded-sm px-3 py-2',
                      isOwn
                        ? 'bg-bleyd-accent/40 border border-bleyd-accent/50 text-right'
                        : 'bg-white/8 text-left',
                    )}
                  >
                    {isOwn ? (
                      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent/80 text-right">
                        You
                      </p>
                    ) : (
                      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-bleyd-accent/80">
                        {authorLabel}
                      </p>
                    )}
                    <p className="text-sm leading-snug text-white/90">{msg.message}</p>
                    <p className="mt-0.5 text-[10px] text-white/38">
                      {new Date(msg.created_at).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Input area */}
        {canSend ? (
          <div className="border-t border-bleyd-accent/20 px-4 pb-4 pt-3">
            {sendError ? (
              <p className="mb-2 text-xs text-[#f2b36f]">{sendError}</p>
            ) : null}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isSending}
                placeholder="Type your message… (Enter to send)"
                className="flex-1 resize-none rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder-white/30 focus:border-bleyd-accent/50 focus:outline-none focus:ring-1 focus:ring-bleyd-accent/50 disabled:opacity-50"
              />
              <Button
                type="button"
                onClick={() => void handleSend()}
                disabled={isSendDisabled}
                className="h-10 shrink-0 rounded-sm px-4 text-xs uppercase tracking-[0.14em]"
              >
                {isSending ? 'Sending...' : 'Send'}
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
