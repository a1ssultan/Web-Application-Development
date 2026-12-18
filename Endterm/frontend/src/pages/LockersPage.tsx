import { Button } from '../components/Button'
import { LockerCard } from '../components/LockerCard'
import { LockerFilters, readLockerParams } from '../components/LockerFilters'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ListStates } from '../components/States'
import { useFetch } from '../hooks/useFetch'
import { useListParams } from '../hooks/useListParams'
import { locationsService } from '../services/locations.service'
import { lockersService } from '../services/lockers.service'

export function LockersPage() {
  const params = useListParams()
  const lockers = useFetch(lockersService.list, readLockerParams(params, 12))
  const locationId = params.get('location_id')

  return (
    <div className="page">
      <PageHeader title="Lockers">Compare sizes and prices, then open a locker to rent it.</PageHeader>
      {locationId && <SelectedLocation id={locationId} />}
      <LockerFilters params={params} />
      <ListStates
        list={lockers}
        onReset={params.reset}
        empty={
          <EmptyState title="No lockers match these filters" action={<Button onClick={params.reset}>Reset filters</Button>}>
            Try another size, a wider price range or a different location.
          </EmptyState>
        }
      >
        {(items) => (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((locker) => (
              <LockerCard key={locker.id} locker={locker} />
            ))}
          </div>
        )}
      </ListStates>
      <Pagination data={lockers.data} noun="locker" onPage={params.setPage} />
    </div>
  )
}

function SelectedLocation({ id }: { id: string }) {
  const { data } = useFetch(locationsService.get, id)
  if (!data) return null
  return (
    <section aria-label="Selected location" className="card mb-4 border-l-4 border-l-brand-600 p-4 text-sm">
      <h2 className="text-base">{data.name}</h2>
      <p className="text-muted">
        {data.address}, {data.city}
      </p>
      {data.description && <p className="mt-2">{data.description}</p>}
    </section>
  )
}
