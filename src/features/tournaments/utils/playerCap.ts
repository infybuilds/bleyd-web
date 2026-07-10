/**
 * Format a tournament's registered players against its cap for display (PRD-07).
 * A null/0 cap means unlimited, shown as "12 · Unlimited" rather than a broken ratio.
 */
export function formatPlayerCap(count: number | null | undefined, max: number | null | undefined): string {
  const current = Math.max(0, count ?? 0)

  if (!max || max <= 0) {
    return `${current} · Unlimited`
  }

  return `${current}/${max}`
}
