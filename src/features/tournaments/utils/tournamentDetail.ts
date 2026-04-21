import type { TournamentMatchResource } from '../types/tournamentDetail'

export function formatDateTime(value?: string | null) {
  if (!value) {
    return 'TBA'
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatScheduleRange(start?: string | null, end?: string | null) {
  if (!start && !end) {
    return 'TBA'
  }

  if (start && !end) {
    return formatDateTime(start)
  }

  if (!start && end) {
    return `Ends ${formatDateTime(end)}`
  }

  return `${formatDateTime(start)} to ${formatDateTime(end)}`
}

export function formatTimeOnly(value?: string | Date | null) {
  if (!value) {
    return 'TBA'
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function normalizeFormatKey(raw?: string | null) {
  if (!raw) {
    return ''
  }

  return raw
    .toLowerCase()
    .trim()
    .replace(/[-\s]+/g, '_')
}

export function formatLabelFromKey(raw?: string | null) {
  const key = normalizeFormatKey(raw)
  if (!key) {
    return 'Unknown'
  }

  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ')
}

export function parseScore(value: string) {
  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }

  const parsed = Number.parseInt(trimmed, 10)
  if (Number.isNaN(parsed) || parsed < 0) {
    return null
  }

  return parsed
}

export function resolveMatchParticipantName(
  match: TournamentMatchResource,
  playerNameById: Map<number, string>,
  side: 1 | 2,
) {
  const participantId = side === 1 ? match.participant1_id : match.participant2_id
  if (!participantId) {
    const pairedParticipantId = side === 1 ? match.participant2_id : match.participant1_id
    if (match.is_bye && pairedParticipantId) {
      return 'BYE'
    }

    return side === 1 ? 'TBD (P1)' : 'TBD (P2)'
  }

  return playerNameById.get(participantId) ?? `Blader #${participantId}`
}

export function resolveMatchStatusKey(match: TournamentMatchResource) {
  if (match.is_bye) {
    return 'bye'
  }

  const apiStatus = normalizeFormatKey(match.status)
  const hasWinner = Boolean(match.winner_player_id)
  const hasResult = Boolean(match.result)
  const hasFinishedAt = Boolean(match.finished_at)
  const hasScores =
    match.participant1_score !== null &&
    match.participant1_score !== undefined &&
    match.participant2_score !== null &&
    match.participant2_score !== undefined

  if (hasWinner || hasResult || hasFinishedAt || hasScores) {
    return 'completed'
  }

  if (apiStatus) {
    return apiStatus
  }

  return 'pending'
}

export function canEditTournamentMatch(
  match: TournamentMatchResource,
  options: { isOrganizerOwner: boolean; isTournamentOngoing: boolean },
) {
  if (!options.isOrganizerOwner || !options.isTournamentOngoing) {
    return false
  }

  if (!match.participant1_id || !match.participant2_id) {
    return false
  }

  return true
}
