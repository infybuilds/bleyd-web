import type { ReactNode } from 'react'
import { useState } from 'react'

import { resolveApiAssetUrl } from '../../../utils/asset-url'

type TournamentBannerProps = {
  /** Raw or absolute banner URL from the API. Normalized internally so every site resolves it identically. */
  url?: string | null
  alt: string
  /** Rendered when there is no URL or the image fails to load (404/403/network). */
  placeholder: ReactNode
  imgClassName?: string
  width?: number
  height?: number
  loading?: 'eager' | 'lazy'
  fetchPriority?: 'high' | 'low' | 'auto'
}

/**
 * Single render path for tournament banners across list, home section, and detail.
 * Normalizes the URL via `resolveApiAssetUrl` and falls back to `placeholder` on load
 * error so a broken URL never shows the browser's broken-image icon.
 */
export function TournamentBanner({
  url,
  alt,
  placeholder,
  imgClassName,
  width,
  height,
  loading,
  fetchPriority,
}: TournamentBannerProps) {
  const resolvedUrl = resolveApiAssetUrl(url)
  // Track the URL that failed rather than a boolean so a new URL re-renders the
  // image without needing an effect to reset the error flag.
  const [erroredUrl, setErroredUrl] = useState<string | null>(null)

  if (!resolvedUrl || erroredUrl === resolvedUrl) {
    return <>{placeholder}</>
  }

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      width={width}
      height={height}
      className={imgClassName}
      loading={loading}
      fetchPriority={fetchPriority}
      onError={() => setErroredUrl(resolvedUrl)}
    />
  )
}
