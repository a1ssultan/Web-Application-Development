import { useCallback } from 'react'
import { useFetch } from '../hooks/useFetch'
import type { useListParams } from '../hooks/useListParams'
import { locationsService } from '../services/locations.service'
import type { LocationParams } from '../types'
import { Button } from './Button'
import { DebouncedField } from './DebouncedField'
import { SelectField } from './Field'
import { SortField } from './SortField'

type Params = ReturnType<typeof useListParams>

export function readLocationParams({ get }: Params, page_size: number): LocationParams {
  return {
    search: get('search'),
    city: get('city'),
    sort_by: get('sort_by'),
    order: get('order'),
    page: get('page'),
    page_size,
  }
}

/** Used by the public page and by the admin page. */
export function LocationFilters({ params }: { params: Params }) {
  const { get, update, reset, hasFilters } = params
  const cities = useFetch(locationsService.cities, null)
  const onSearch = useCallback((search: string) => update({ search }, { replace: true }), [update])

  return (
    <section aria-label="Filters" className="card mb-6 grid grid-cols-2 items-start gap-3 p-4 md:grid-cols-4">
      <div className="col-span-2">
        <DebouncedField
          label="Search"
          type="search"
          placeholder="Name, address or city"
          value={get('search')}
          onChange={onSearch}
        />
      </div>
      <SelectField label="City" value={get('city')} onChange={(event) => update({ city: event.target.value })}>
        <option value="">All cities</option>
        {cities.data?.map((city) => (
          <option key={city}>{city}</option>
        ))}
      </SelectField>
      <SortField
        params={params}
        options={{
          '': 'Name',
          'city:asc': 'City',
          'available_lockers:desc': 'Most free lockers',
          'created_at:desc': 'Newest first',
        }}
      />
      {hasFilters && (
        <div className="col-span-full">
          <Button variant="ghost" size="sm" onClick={reset} className="-ml-3">
            Reset filters
          </Button>
        </div>
      )}
    </section>
  )
}
