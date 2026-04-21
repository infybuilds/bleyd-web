import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'

import {
  fetchTournamentMatches,
  fetchTournamentPlayers,
  reportTournamentMatchResult,
} from '../services/tournamentDetailService'
import type {
  MatchModalTab,
  MatchReportResult,
  TournamentMatchResource,
  TournamentPlayerResource,
} from '../types/tournamentDetail'
import { parseScore } from '../utils/tournamentDetail'

type UseTournamentMatchReportOptions = {
  idOrSlug: string | null
  token?: string | null
  matches: TournamentMatchResource[]
  setMatches: Dispatch<SetStateAction<TournamentMatchResource[]>>
  setPlayers: Dispatch<SetStateAction<TournamentPlayerResource[]>>
  resolveErrorMessage: (error: unknown) => string
  onAfterReport?: () => Promise<void> | void
}

export function useTournamentMatchReport({
  idOrSlug,
  token,
  matches,
  setMatches,
  setPlayers,
  resolveErrorMessage,
  onAfterReport,
}: UseTournamentMatchReportOptions) {
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null)
  const [matchModalTab, setMatchModalTab] = useState<MatchModalTab>('report')
  const [reportResult, setReportResult] = useState<Extract<MatchReportResult, 'p1' | 'p2'>>('p1')
  const [reportWinnerId, setReportWinnerId] = useState<number | null>(null)
  const [participant1ScoreInput, setParticipant1ScoreInput] = useState('')
  const [participant2ScoreInput, setParticipant2ScoreInput] = useState('')
  const [reportErrorMessage, setReportErrorMessage] = useState<string | null>(null)
  const [reportingMatchId, setReportingMatchId] = useState<number | null>(null)

  const selectedMatch = useMemo(() => {
    if (!selectedMatchId) {
      return null
    }

    return matches.find((entry) => entry.id === selectedMatchId) ?? null
  }, [matches, selectedMatchId])

  useEffect(() => {
    if (!selectedMatchId) {
      return
    }

    const stillExists = matches.some((match) => match.id === selectedMatchId)
    if (!stillExists) {
      setSelectedMatchId(null)
      setReportErrorMessage(null)
    }
  }, [matches, selectedMatchId])

  useEffect(() => {
    if (!selectedMatch) {
      return
    }

    const s1 = parseScore(participant1ScoreInput)
    const s2 = parseScore(participant2ScoreInput)

    if (s1 === null || s2 === null || s1 === s2) {
      return
    }

    if (s1 > s2) {
      setReportResult('p1')
      setReportWinnerId(selectedMatch.participant1_id ?? null)
    } else {
      setReportResult('p2')
      setReportWinnerId(selectedMatch.participant2_id ?? null)
    }
  }, [participant1ScoreInput, participant2ScoreInput, selectedMatch])

  function openMatchReportModal(match: TournamentMatchResource) {
    const participant1Id = match.participant1_id ?? null
    const participant2Id = match.participant2_id ?? null
    const winnerId = match.winner_player_id ?? participant1Id ?? participant2Id
    const nextResult: Extract<MatchReportResult, 'p1' | 'p2'> =
      winnerId && participant2Id && winnerId === participant2Id ? 'p2' : 'p1'

    setSelectedMatchId(match.id)
    setMatchModalTab('report')
    setReportResult(nextResult)
    setReportWinnerId(winnerId)
    setParticipant1ScoreInput(
      match.participant1_score === null || match.participant1_score === undefined
        ? ''
        : String(match.participant1_score),
    )
    setParticipant2ScoreInput(
      match.participant2_score === null || match.participant2_score === undefined
        ? ''
        : String(match.participant2_score),
    )
    setReportErrorMessage(null)
  }

  function closeMatchReportModal() {
    if (reportingMatchId !== null) {
      return
    }

    setSelectedMatchId(null)
    setReportErrorMessage(null)
  }

  async function handleReportMatchResult() {
    if (!idOrSlug || !token || !selectedMatch || reportingMatchId !== null) {
      return
    }

    const participant1Score = parseScore(participant1ScoreInput)
    const participant2Score = parseScore(participant2ScoreInput)
    if (participant1Score === null || participant2Score === null) {
      setReportErrorMessage('Enter valid non-negative scores for both participants.')
      return
    }

    const expectedWinnerPlayerId =
      reportResult === 'p1' ? selectedMatch.participant1_id ?? null : selectedMatch.participant2_id ?? null
    const winnerPlayerId = reportWinnerId
    if (!winnerPlayerId || !expectedWinnerPlayerId || winnerPlayerId !== expectedWinnerPlayerId) {
      setReportErrorMessage('Winner could not be resolved for this match.')
      return
    }

    setReportingMatchId(selectedMatch.id)
    setReportErrorMessage(null)

    try {
      const updatedMatch = await reportTournamentMatchResult(
        idOrSlug,
        selectedMatch.id,
        {
          result: reportResult,
          winner_player_id: winnerPlayerId,
          participant1_score: participant1Score,
          participant2_score: participant2Score,
        },
        token,
      )

      setMatches((current) =>
        current.map((match) => (match.id === updatedMatch.id ? { ...match, ...updatedMatch } : match)),
      )

      if (onAfterReport) {
        await onAfterReport()
      } else {
        const [nextMatches, nextPlayers] = await Promise.all([
          fetchTournamentMatches(idOrSlug, token),
          fetchTournamentPlayers(idOrSlug, token),
        ])

        setMatches(nextMatches)
        setPlayers(nextPlayers)
      }

      setSelectedMatchId(null)
    } catch (error) {
      setReportErrorMessage(resolveErrorMessage(error))
    } finally {
      setReportingMatchId(null)
    }
  }

  return {
    selectedMatch,
    matchModalTab,
    setMatchModalTab,
    reportingMatchId,
    openMatchReportModal,
    closeMatchReportModal,
    reportResult,
    setReportResult,
    reportWinnerId,
    setReportWinnerId,
    participant1ScoreInput,
    setParticipant1ScoreInput,
    participant2ScoreInput,
    setParticipant2ScoreInput,
    reportErrorMessage,
    handleReportMatchResult,
  }
}
