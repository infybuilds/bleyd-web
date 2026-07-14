import { useQuery } from '@tanstack/react-query'

import {
  getCitiesQueryOptions,
  getProvincesQueryOptions,
  getRegionsQueryOptions,
} from '../../features/auth/services/authService'
import { cn } from '../../utils/cn'

export type LocationFilterValue = {
  regionId: number | null
  provinceId: number | null
  cityId: number | null
}

const SELECT_CLASS =
  'h-8 w-full rounded-sm border border-white/15 bg-black/30 px-2 text-xs text-white [color-scheme:dark] focus:border-bleyd-accent/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50'

/**
 * Cascading Region → Province → City filter (PRD-48). Selecting a broader level
 * resets the narrower ones. Emits ids (or null for "all") to the caller, which
 * owns applying them to its query.
 */
export function LocationFilter({
  value,
  onChange,
  className,
}: {
  value: LocationFilterValue
  onChange: (next: LocationFilterValue) => void
  className?: string
}) {
  const regionsQuery = useQuery(getRegionsQueryOptions())
  const provincesQuery = useQuery({
    ...getProvincesQueryOptions(value.regionId ?? 0),
    enabled: value.regionId !== null,
  })
  const citiesQuery = useQuery({
    ...getCitiesQueryOptions(value.provinceId ?? 0),
    enabled: value.provinceId !== null,
  })

  return (
    <div className={cn('grid gap-2 sm:grid-cols-3', className)}>
      <select
        aria-label="Filter by region"
        className={SELECT_CLASS}
        value={value.regionId ?? ''}
        onChange={(event) =>
          onChange({
            regionId: event.target.value ? Number(event.target.value) : null,
            provinceId: null,
            cityId: null,
          })
        }
      >
        <option value="">All regions</option>
        {regionsQuery.data?.map((region) => (
          <option key={region.id} value={region.id}>
            {region.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by province"
        className={SELECT_CLASS}
        value={value.provinceId ?? ''}
        disabled={value.regionId === null}
        onChange={(event) =>
          onChange({
            ...value,
            provinceId: event.target.value ? Number(event.target.value) : null,
            cityId: null,
          })
        }
      >
        <option value="">All provinces</option>
        {provincesQuery.data?.map((province) => (
          <option key={province.id} value={province.id}>
            {province.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by city"
        className={SELECT_CLASS}
        value={value.cityId ?? ''}
        disabled={value.provinceId === null}
        onChange={(event) =>
          onChange({
            ...value,
            cityId: event.target.value ? Number(event.target.value) : null,
          })
        }
      >
        <option value="">All cities</option>
        {citiesQuery.data?.map((city) => (
          <option key={city.id} value={city.id}>
            {city.name}
          </option>
        ))}
      </select>
    </div>
  )
}
