import { useEffect, useRef, useState } from 'react'
import type { TouchEvent as ReactTouchEvent } from 'react'

type UseAutoAdvanceCarouselOptions = {
  itemCount: number
  autoPlay?: boolean
  intervalMs?: number
  swipeThreshold?: number
}

export function useAutoAdvanceCarousel({
  itemCount,
  autoPlay = true,
  intervalMs = 3000,
  swipeThreshold = 40,
}: UseAutoAdvanceCarouselOptions) {
  const [requestedIndex, setRequestedIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const activeIndex = itemCount <= 0 ? 0 : Math.min(requestedIndex, itemCount - 1)

  useEffect(() => {
    if (!autoPlay || isPaused || itemCount <= 1) {
      return
    }

    const intervalId = window.setInterval(() => {
      setRequestedIndex((currentIndex) => (currentIndex + 1) % itemCount)
    }, intervalMs)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [autoPlay, intervalMs, isPaused, itemCount])

  function goTo(index: number) {
    if (itemCount <= 0) {
      return
    }

    const normalizedIndex = ((index % itemCount) + itemCount) % itemCount
    setRequestedIndex(normalizedIndex)
  }

  function goToNext() {
    if (itemCount <= 1) {
      return
    }

    setRequestedIndex((currentIndex) => (currentIndex + 1) % itemCount)
  }

  function goToPrevious() {
    if (itemCount <= 1) {
      return
    }

    setRequestedIndex((currentIndex) => (currentIndex - 1 + itemCount) % itemCount)
  }

  function pauseAutoPlay() {
    setIsPaused(true)
  }

  function resumeAutoPlay() {
    setIsPaused(false)
  }

  function handleTouchStart(event: ReactTouchEvent<HTMLElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null
    pauseAutoPlay()
  }

  function handleTouchEnd(event: ReactTouchEvent<HTMLElement>) {
    const startX = touchStartX.current
    touchStartX.current = null

    if (startX === null) {
      resumeAutoPlay()
      return
    }

    const endX = event.changedTouches[0]?.clientX ?? startX
    const deltaX = endX - startX

    if (Math.abs(deltaX) >= swipeThreshold) {
      if (deltaX < 0) {
        goToNext()
      } else {
        goToPrevious()
      }
    }

    resumeAutoPlay()
  }

  return {
    activeIndex,
    isPaused,
    goTo,
    goToNext,
    goToPrevious,
    pauseAutoPlay,
    resumeAutoPlay,
    handleTouchStart,
    handleTouchEnd,
  }
}
