import { useEffect, useRef, useState } from 'react'

import { fetchRequestImageBlob } from '../services/adminService'

type ProofModal = { blobUrl: string; label: string }

/**
 * Fetches an authenticated request-image (ID front/back, proof, etc.) as a blob, exposes it
 * as an object URL for a modal, and revokes the URL on replace/close/unmount to avoid leaks.
 * Shared by admin surfaces that preview submitted verification images (PRD-01, PRD-03).
 */
export function useRequestImagePreview() {
  const [loadingUrl, setLoadingUrl] = useState<string | null>(null)
  const [proofModal, setProofModal] = useState<ProofModal | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [])

  function closeProofModal() {
    setProofModal(null)
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
  }

  async function viewImage(imageUrl: string, label: string) {
    if (loadingUrl === imageUrl) {
      return
    }

    setLoadingUrl(imageUrl)
    setErrorMessage(null)

    try {
      const blob = await fetchRequestImageBlob(imageUrl)
      const objectUrl = URL.createObjectURL(blob)
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
      }
      blobUrlRef.current = objectUrl
      setProofModal({ blobUrl: objectUrl, label })
    } catch {
      setErrorMessage('Unable to load ID image. Please try again.')
    } finally {
      setLoadingUrl(null)
    }
  }

  return { loadingUrl, proofModal, errorMessage, viewImage, closeProofModal }
}
