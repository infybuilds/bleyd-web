import type { LocationFilterValue } from '../../../components/filters/LocationFilter'

export type TournamentTab =
  | 'upcoming'
  | 'ongoing'
  | 'your'
  | 'joined'
  | 'joined_history'
  | 'organizer_history'

export type TournamentVisibleSortMode = 'starts_at' | 'city'

export type TournamentListState = {
  page: number
  scope: TournamentTab
  search: string
  sort: TournamentVisibleSortMode
  locationFilter: LocationFilterValue
}

export type TournamentListStatePatch = Partial<TournamentListState>

const TOURNAMENT_TABS: readonly TournamentTab[] = [
  'upcoming',
  'ongoing',
  'your',
  'joined',
  'joined_history',
  'organizer_history',
]

function parsePositiveInteger(value: string | null, fallback: number): number {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function parseOptionalPositiveInteger(value: string | null): number | null {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

function isTournamentTab(value: string | null): value is TournamentTab {
  return TOURNAMENT_TABS.some((tab) => tab === value)
}

export function parseTournamentListState(searchParams: URLSearchParams): TournamentListState {
  const scopeValue = searchParams.get('scope')

  return {
    page: parsePositiveInteger(searchParams.get('page'), 1),
    scope: isTournamentTab(scopeValue) ? scopeValue : 'upcoming',
    search: searchParams.get('search') ?? '',
    sort: searchParams.get('sort') === 'city' ? 'city' : 'starts_at',
    locationFilter: {
      regionId: parseOptionalPositiveInteger(searchParams.get('region_id')),
      provinceId: parseOptionalPositiveInteger(searchParams.get('province_id')),
      cityId: parseOptionalPositiveInteger(searchParams.get('city_id')),
    },
  }
}

function setOptionalPositiveInteger(
  searchParams: URLSearchParams,
  key: string,
  value: number | null,
) {
  if (value === null || !Number.isInteger(value) || value < 1) {
    searchParams.delete(key)
    return
  }

  searchParams.set(key, String(value))
}

export function updateTournamentListSearchParams(
  current: URLSearchParams,
  patch: TournamentListStatePatch,
): URLSearchParams {
  const next = new URLSearchParams(current)

  if (patch.page !== undefined) {
    if (patch.page <= 1) {
      next.delete('page')
    } else {
      next.set('page', String(Math.trunc(patch.page)))
    }
  }

  if (patch.scope !== undefined) {
    if (patch.scope === 'upcoming') {
      next.delete('scope')
    } else {
      next.set('scope', patch.scope)
    }
  }

  if (patch.search !== undefined) {
    if (patch.search.trim()) {
      next.set('search', patch.search)
    } else {
      next.delete('search')
    }
  }

  if (patch.sort !== undefined) {
    if (patch.sort === 'starts_at') {
      next.delete('sort')
    } else {
      next.set('sort', patch.sort)
    }
  }

  if (patch.locationFilter !== undefined) {
    setOptionalPositiveInteger(next, 'region_id', patch.locationFilter.regionId)
    setOptionalPositiveInteger(next, 'province_id', patch.locationFilter.provinceId)
    setOptionalPositiveInteger(next, 'city_id', patch.locationFilter.cityId)
  }

  return next
}
