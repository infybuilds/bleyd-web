import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import type { NewsItem } from '../types/homepage'

import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { RichTextContent } from '../../editorial/components/RichTextContent'
import { stripRichTextToPlainText } from '../../editorial/utils/richText'
import { useAutoAdvanceCarousel } from '../hooks/useAutoAdvanceCarousel'
import { SectionShell } from './SectionShell'

type NewsSectionProps = {
  items: NewsItem[]
  status?: 'idle' | 'loading' | 'success' | 'error'
  source?: 'mock' | 'api'
  errorMessage?: string
  onRetry?: () => void
}

export function NewsSection({
  items,
  status = 'idle',
  source = 'api',
  errorMessage,
  onRetry,
}: NewsSectionProps) {
  const isLoading = status === 'loading'
  const [selected, setSelected] = useState<NewsItem | null>(null)
  const {
    activeIndex,
    goTo,
    goToNext,
    goToPrevious,
    pauseAutoPlay,
    resumeAutoPlay,
    handleTouchStart,
    handleTouchEnd,
  } = useAutoAdvanceCarousel({
    itemCount: items.length,
    autoPlay: !isLoading && !errorMessage && !selected,
  })
  const activeItem = items[activeIndex] ?? null
  const detailBodyHtml = selected?.bodyHtml?.trim() ?? ''
  const detailBodyText = stripRichTextToPlainText(detailBodyHtml)
  const detailSummary = selected?.summary?.trim() ?? ''
  const hasDistinctBody = detailBodyText !== '' && detailBodyText !== detailSummary

  return (
    <SectionShell
      title="News"
      description="Featured stories and announcements"
      action={source === 'api' ? <Badge tone="accent">Live</Badge> : null}
      contentClassName="pt-1"
    >
      <CardInset className="overflow-x-hidden p-2">
        {isLoading ? (
          <div className="flex gap-3 overflow-hidden" aria-label="Loading news">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-[160px] w-[220px] shrink-0 animate-pulse rounded-sm border border-white/8 bg-white/5"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && errorMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-amber-400/20 bg-amber-300/5 px-3 py-2.5">
            <p className="text-xs text-amber-100/90">Unable to load news: {errorMessage}</p>
            {onRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                Retry
              </Button>
            ) : null}
          </div>
        ) : null}

        {!isLoading && !errorMessage && items.length === 0 ? (
          <div className="rounded-sm border border-white/10 bg-white/5 px-3 py-4 text-center text-sm text-white/65">
            No news published yet.
          </div>
        ) : null}

        {!isLoading && !errorMessage && activeItem ? (
          <div
            className="space-y-3 [touch-action:pan-y]"
            onMouseEnter={pauseAutoPlay}
            onMouseLeave={resumeAutoPlay}
            onFocusCapture={pauseAutoPlay}
            onBlurCapture={resumeAutoPlay}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <button
              type="button"
              onClick={() => setSelected(activeItem)}
              className="w-full overflow-hidden rounded-sm border border-white/10 bg-black/20 text-left transition hover:border-white/22 hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
            >
              {activeItem.imageUrl ? (
                <div className="h-40 overflow-hidden border-b border-white/8 bg-black/30 sm:h-52">
                  <img
                    src={activeItem.imageUrl}
                    alt=""
                    width={1600}
                    height={900}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="h-3 bg-gradient-to-r from-bleyd-accent/30 via-bleyd-accent/10 to-transparent" />
              )}

              <div className="space-y-3 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="muted" className="px-2 text-[9px] tracking-[0.12em]">
                    {activeIndex + 1} / {items.length}
                  </Badge>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
                    {activeItem.dateLabel}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm font-semibold uppercase tracking-[0.08em] text-white sm:text-base">
                    {activeItem.title}
                  </p>
                  <p className="line-clamp-4 text-sm leading-6 text-white/68">
                    {activeItem.summary}
                  </p>
                </div>

                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-bleyd-accent/85">
                  Tap to read full update
                </p>
              </div>
            </button>

            {items.length > 1 ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="muted"
                    size="sm"
                    onClick={goToPrevious}
                    className="h-8 w-8 px-0"
                    aria-label="Previous news item"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="muted"
                    size="sm"
                    onClick={goToNext}
                    className="h-8 w-8 px-0"
                    aria-label="Next news item"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="flex items-center gap-1.5">
                  {items.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-label={`Show news item ${index + 1}`}
                      aria-current={index === activeIndex}
                      className={
                        index === activeIndex
                          ? 'h-2.5 w-6 rounded-full bg-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black'
                          : 'h-2.5 w-2.5 rounded-full bg-white/22 transition hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black'
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardInset>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent
          className="max-h-[85vh] overscroll-contain border-white/12 bg-[#0e1117] text-white sm:max-w-lg"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
              {selected?.title}
            </DialogTitle>
          </DialogHeader>
          {selected?.imageUrl ? (
            <div className="-mx-6 -mt-2 overflow-hidden border-y border-white/10">
              <img
                src={selected.imageUrl}
                alt=""
                width={1600}
                height={900}
                className="max-h-48 w-full object-cover"
                loading="lazy"
              />
            </div>
          ) : null}
          {detailSummary ? <p className="text-sm leading-6 text-white/82">{detailSummary}</p> : null}
          {hasDistinctBody ? (
            <div className="max-h-[38vh] overflow-y-auto pr-1">
              <RichTextContent html={detailBodyHtml} />
            </div>
          ) : null}
          <p className="text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/80">
            {selected?.dateLabel}
          </p>
        </DialogContent>
      </Dialog>
    </SectionShell>
  )
}
