import { useCallback } from 'react'
import { useFetch } from '../hooks/useFetch'
import type { useListParams } from '../hooks/useListParams'
import { locationsService } from '../services/locations.service'
import type { LockerParams } from '../types'
import { SIZE_INFO } from '../utils/format'
import { Button } from './Button'
import { DebouncedField } from './DebouncedField'
import { SelectField } from './Field'
import { SortField } from './SortField'

type Params = ReturnType<typeof useListParams>

/** Reads the locker filters from the URL. */
export function readLockerParams({ get }: Params, page_size: number): LockerParams {
  return {
    search: get('search'),
    size: get('size'),
    location_id: get('location_id'),
    city: get('city'),
    available: get('available'),
    min_price: get('min_price'),
    max_price: get('max_price'),
    sort_by: get('sort_by'),
    order: get('order'),
    page: get('page'),
    page_size,
  }
}

/** Used by the public catalog and by the admin page. */
export function LockerFilters({ params }: { params: Params }) {
  const { get, update, reset, hasFilters } = params
  const cities = useFetch(locationsService.cities, null)
  const locations = useFetch(locationsService.list, { city: get('city'), page_size: 100 })

  const onSearch = useCallback((search: string) => update({ search }, { replace: true }), [update])
  const onMinPrice = useCallback((min_price: string) => update({ min_price }, { replace: true }), [update])
  const onMaxPrice = useCallback((max_price: string) => update({ max_price }, { replace: true }), [update])

  return (
    <section aria-label="Filters" className="card mb-6 grid grid-cols-2 items-start gap-3 p-4 md:grid-cols-4">
      <div className="col-span-2">
        <DebouncedField
          label="Search"
          type="search"
          placeholder="Locker number, location or city"
          value={get('search')}
          onChange={onSearch}
        />
      </div>
      <SelectField
        label="City"
        value={get('city')}
        onChange={(event) => update({ city: event.target.value, location_id: '' })}
      >
        <option value="">All cities</option>
        {cities.data?.map((city) => (
          <option key={city}>{city}</option>
        ))}
      </SelectField>
      <SelectField
        label="Location"
        value={get('location_id')}
        onChange={(event) => update({ location_id: event.target.value })}
      >
        <option value="">All locations</option>
        {locations.data?.items.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}
          </option>
        ))}
      </SelectField>
      <SelectField label="Size" value={get('size')} onChange={(event) => update({ size: event.target.value })}>
        <option value="">Any size</option>
        {Object.entries(SIZE_INFO).map(([size, { label }]) => (
          <option key={size} value={size}>
            {label}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Availability"
        value={get('available')}
        onChange={(event) => update({ available: event.target.value })}
      >
        <option value="">Any</option>
        <option value="true">Available now</option>
        <option value="false">Not available</option>
      </SelectField>
      <div className="col-span-2 grid grid-cols-2 gap-3 md:col-span-1">
        <DebouncedField
          label="Min ₸/h"
          type="number"
          min={0}
          placeholder="0"
          value={get('min_price')}
          onChange={onMinPrice}
        />
        <DebouncedField
          label="Max ₸/h"
          type="number"
          min={0}
          placeholder="Any"
          value={get('max_price')}
          onChange={onMaxPrice}
        />
      </div>
      <div className="col-span-2 md:col-span-1">
        <SortField
          params={params}
          options={{
            '': 'Locker number',
            'hourly_rate:asc': 'Price: low to high',
            'hourly_rate:desc': 'Price: high to low',
            'created_at:desc': 'Newest first',
          }}
        />
      </div>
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
