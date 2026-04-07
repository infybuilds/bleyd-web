import type {
  PublicHomeRankingTeaser,
  PublicHomeTournamentTeaser,
} from '../data/mockPublicHomeData'
import { apiRequest } from '../../../services/http/client'

type PublicHomeFeedResponse = {
  tournaments?: Array<{
    id: string
    title: string
    city: string
    date_label: string
  }>
  top_bladers?: Array<{
    id: string
    rank: number
    name: string
    city: string
    points_label: string
  }>
}

export type PublicHomeFeed = {
  tournaments: PublicHomeTournamentTeaser[]
  topBladers: PublicHomeRankingTeaser[]
}

export async function fetchPublicHomeFeed(
  signal?: AbortSignal,
): Promise<PublicHomeFeed> {
  try {
    const response = await apiRequest<PublicHomeFeedResponse>('/public-home', {
      signal,
    })

    return {
      tournaments: Array.isArray(response.tournaments)
        ? response.tournaments.map((item) => ({
            id: item.id,
            title: item.title,
            city: item.city,
            dateLabel: item.date_label,
          }))
        : [],
      topBladers: Array.isArray(response.top_bladers)
        ? response.top_bladers.map((item) => ({
            id: item.id,
            rank: item.rank,
            name: item.name,
            city: item.city,
            pointsLabel: item.points_label,
          }))
        : [],
    }
  } catch {
    return {
      tournaments: [],
      topBladers: [],
    }
  }
}
