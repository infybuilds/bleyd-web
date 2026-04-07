import { useEffect, useState } from 'react'

import type {
  PublicHomeRankingTeaser,
  PublicHomeTournamentTeaser,
} from '../data/mockPublicHomeData'
import { fetchPublicHomeFeed } from '../services/publicHomeService'

type PublicHomeData = {
  tournaments: PublicHomeTournamentTeaser[]
  tournamentsLoading: boolean
  topBladers: PublicHomeRankingTeaser[]
  topBladersLoading: boolean
}

export function usePublicHomeData(): PublicHomeData {
  const [tournaments, setTournaments] = useState<PublicHomeTournamentTeaser[]>([])
  const [tournamentsLoading, setTournamentsLoading] = useState(true)
  const [topBladers, setTopBladers] = useState<PublicHomeRankingTeaser[]>([])
  const [topBladersLoading, setTopBladersLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    void fetchPublicHomeFeed(signal).then((data) => {
      setTournaments(data.tournaments)
      setTopBladers(data.topBladers)
      setTournamentsLoading(false)
      setTopBladersLoading(false)
    })

    return () => {
      controller.abort()
    }
  }, [])

  return { tournaments, tournamentsLoading, topBladers, topBladersLoading }
}
