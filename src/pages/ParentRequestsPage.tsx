import { useEffect, useRef, useState } from 'react'

import { Check, Loader2, ShieldCheck, X } from 'lucide-react'

import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { MainLayout } from '../components/layouts/MainLayout'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardInset, CardTitle } from '../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import {
  fetchPendingParentRequests,
  fetchRequestImageBlob,
  reviewParentRequest,
  type ParentRequestItem,
} from '../features/admin/services/adminService'
import { cn } from '../utils/cn'

function requestTypeLabel(type: ParentRequestItem['request_type']) {
  return type === 'additional_child_slot' ? 'Additional Slot' : 'Parent Access'
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return 'N/A'
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed)
}

type ParentRequestsPageProps = {
  standalone?: boolean
}

export function ParentRequestsPage({ standalone = true }: ParentRequestsPageProps) {
  const [requests, setRequests] = useState<ParentRequestItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [actioningRequestId, setActioningRequestId] = useState<number | null>(null)
  const [viewingImageUrl, setViewingImageUrl] = useState<string | null>(null)
  const [proofModal, setProofModal] = useState<{ blobUrl: string; label: string } | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  async function loadRequests() {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      const parentRequests = await fetchPendingParentRequests()
      setRequests(parentRequests)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to load parent requests.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadRequests()
  }, [])

  function closeProofModal() {
    setProofModal(null)
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
  }

  async function handleViewImage(imageUrl: string, label: string) {
    if (viewingImageUrl === imageUrl) {
      return
    }

    setViewingImageUrl(imageUrl)

    try {
      const blob = await fetchRequestImageBlob(imageUrl)
      const objectUrl = URL.createObjectURL(blob)
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
      }
      blobUrlRef.current = objectUrl
      setProofModal({ blobUrl: objectUrl, label })
    } catch {
      setFeedbackMessage('Unable to load image. Please try again.')
    } finally {
      setViewingImageUrl(null)
    }
  }

  async function handleReview(requestId: number, status: 'approved' | 'declined') {
    if (actioningRequestId !== null) {
      return
    }

    const request = requests.find((item) => item.id === requestId)
    const label = request ? requestTypeLabel(request.request_type).toLowerCase() : 'parent request'

    const prompt =
      status === 'approved'
        ? `Approve this ${label}?`
        : `Decline this ${label}?`

    if (!window.confirm(prompt)) {
      return
    }

    setActioningRequestId(requestId)
    setFeedbackMessage(null)

    try {
      await reviewParentRequest(requestId, status)
      setRequests((current) => current.filter((item) => item.id !== requestId))
      setFeedbackMessage(
        status === 'approved'
          ? `${request ? requestTypeLabel(request.request_type) : 'Parent'} request approved.`
          : `${request ? requestTypeLabel(request.request_type) : 'Parent'} request declined.`,
      )
    } catch (error) {
      setFeedbackMessage(
        error instanceof Error ? error.message : 'Unable to review parent request.',
      )
    } finally {
      setActioningRequestId(null)
    }
  }

  const content = (
    <section className="space-y-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-white/8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-bleyd-accent" aria-hidden="true" />
                    <CardTitle className="text-sm sm:text-base">Parent Requests</CardTitle>
                    <Badge tone="accent">Reviewer</Badge>
                  </div>
                  <p className="text-xs text-white/58">
                    Review parent access and additional child-slot requests from verified member accounts.
                  </p>
                </div>
                <Button variant="muted" size="sm" onClick={() => void loadRequests()} disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Refreshing…
                    </>
                  ) : (
                    'Refresh'
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {feedbackMessage ? (
                <CardInset className="border-white/10 px-3 py-2">
                  <p aria-live="polite" className="text-xs text-bleyd-accent">{feedbackMessage}</p>
                </CardInset>
              ) : null}

              {isLoading ? (
                <CardInset aria-live="polite" className="flex items-center gap-2 border-white/10 text-sm text-white/75">
                  <Loader2 className="size-4 animate-spin text-bleyd-accent" aria-hidden="true" />
                  Loading parent requests…
                </CardInset>
              ) : errorMessage ? (
                <CardInset className="border-[#f2b36f]/40 px-3 py-5">
                  <p className="text-sm text-[#f2b36f]">{errorMessage}</p>
                </CardInset>
              ) : requests.length === 0 ? (
                <CardInset className="border-white/10 px-3 py-5">
                  <p className="text-sm text-white/66">No pending parent-related requests.</p>
                </CardInset>
              ) : (
                <>
                  <div className="hidden grid-cols-[1.4fr_1.2fr_1fr_auto] gap-3 border-b border-white/8 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85 md:grid">
                    <span>Requester</span>
                    <span>Email</span>
                    <span>Submitted</span>
                    <span className="text-right">Action</span>
                  </div>
                  <div className="space-y-2 md:space-y-0">
                    {requests.map((request) => (
                      <div
                        key={request.id}
                        className="rounded-md border border-white/10 bg-black/20 p-3 md:grid md:grid-cols-[1.4fr_1.2fr_1fr_auto] md:items-center md:gap-3 md:rounded-none md:border-x-0 md:border-b-0 md:bg-transparent md:px-3 md:py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-[0.12em] text-white/45 md:hidden">
                            Requester
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm text-white/90">
                              {request.requester_user?.blader_name || `User #${request.requester_user_id}`}
                            </p>
                            <Badge tone={request.request_type === 'additional_child_slot' ? 'muted' : 'accent'}>
                              {requestTypeLabel(request.request_type)}
                            </Badge>
                          </div>
                          {request.request_type === 'additional_child_slot' ? (
                            <p className="mt-1 text-xs text-white/55">
                              Requested +{request.requested_additional_slots ?? 1} child slot.
                            </p>
                          ) : null}
                          {(request.id_front_image_url || request.id_back_image_url) ? (
                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              {request.id_front_image_url ? (
                                <button
                                  type="button"
                                  disabled={viewingImageUrl === request.id_front_image_url}
                                  onClick={() => void handleViewImage(request.id_front_image_url!, 'Primary Proof')}
                                  className="text-bleyd-accent hover:underline disabled:opacity-60"
                                >
                                  {viewingImageUrl === request.id_front_image_url ? 'Loading…' : 'View primary proof'}
                                </button>
                              ) : null}
                              {request.id_back_image_url ? (
                                <button
                                  type="button"
                                  disabled={viewingImageUrl === request.id_back_image_url}
                                  onClick={() => void handleViewImage(request.id_back_image_url!, 'Secondary Proof')}
                                  className="text-bleyd-accent hover:underline disabled:opacity-60"
                                >
                                  {viewingImageUrl === request.id_back_image_url ? 'Loading…' : 'View secondary proof'}
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-white/45 md:hidden">
                            Email
                          </p>
                          <p className="truncate text-sm text-white/70">
                            {request.requester_user?.email || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <p className="mt-2 text-[11px] uppercase tracking-[0.12em] text-white/45 md:hidden">
                            Submitted
                          </p>
                          <p className="text-sm text-white/70">{formatDateTime(request.created_at)}</p>
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end md:mt-0">
                          <Button
                            size="sm"
                            onClick={() => {
                              void handleReview(request.id, 'approved')
                            }}
                            disabled={actioningRequestId === request.id}
                            className="min-w-24 w-full sm:w-auto"
                          >
                            <Check className="size-4" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            variant="muted"
                            size="sm"
                            onClick={() => {
                              void handleReview(request.id, 'declined')
                            }}
                            disabled={actioningRequestId === request.id}
                            className={cn('min-w-24 w-full border-white/20 text-white/85 hover:border-white/35 sm:w-auto')}
                          >
                            <X className="size-4" aria-hidden="true" />
                            Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
      <Dialog open={proofModal !== null} onOpenChange={(open) => { if (!open) closeProofModal() }}>
        <DialogContent className="max-w-3xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{proofModal?.label ?? 'Proof Image'}</DialogTitle>
          </DialogHeader>
          {proofModal ? (
            <div className="flex items-center justify-center overflow-hidden rounded-md bg-black/40">
              <img
                src={proofModal.blobUrl}
                alt={proofModal.label}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )

  if (!standalone) {
    return content
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell variant="narrow">
        {content}
      </AuthenticatedPageShell>
    </MainLayout>
  )
}

export default ParentRequestsPage
