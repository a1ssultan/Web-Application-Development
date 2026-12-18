import { useCallback } from 'react'
import type { useListParams } from '../hooks/useListParams'
import type { RentalStatus } from '../types'
import { STATUS_LABELS } from '../utils/format'
import { Button } from './Button'
import { DebouncedField } from './DebouncedField'
import { SelectField, TextField } from './Field'
import { SortField } from './SortField'

interface Props {
  params: ReturnType<typeof useListParams>
  statuses: RentalStatus[]
  searchPlaceholder: string
}

/** Used by "My rentals" and by the admin page. */
export function RentalFilters({ params, statuses, searchPlaceholder }: Props) {
  const { get, update, reset, hasFilters } = params
  const onSearch = useCallback((search: string) => update({ search }, { replace: true }), [update])

  return (
    <section aria-label="Filters" className="card mb-4 grid grid-cols-2 items-start gap-3 p-4 md:grid-cols-6">
      <div className="col-span-2">
        <DebouncedField
          label="Search"
          type="search"
          placeholder={searchPlaceholder}
          value={get('search')}
          onChange={onSearch}
        />
      </div>
      <SelectField label="Status" value={get('status')} onChange={(event) => update({ status: event.target.value })}>
        <option value="">All</option>
        {statuses.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </SelectField>
      <SortField
        params={params}
        options={{
          '': 'Newest first',
          'start_time:asc': 'Oldest first',
          'end_time:asc': 'Ending soonest',
          'total_price:desc': 'Highest price',
          'total_price:asc': 'Lowest price',
        }}
      />
      <TextField
        label="Started from"
        type="date"
        max={get('date_to') || undefined}
        value={get('date_from')}
        onChange={(event) => update({ date_from: event.target.value })}
      />
      <TextField
        label="Started until"
        type="date"
        min={get('date_from') || undefined}
        value={get('date_to')}
        onChange={(event) => update({ date_to: event.target.value })}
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
