import { Button } from '../components/Button'
import { LocationCard } from '../components/LocationCard'
import { LocationFilters, readLocationParams } from '../components/LocationFilters'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ListStates } from '../components/States'
import { useFetch } from '../hooks/useFetch'
import { useListParams } from '../hooks/useListParams'
import { locationsService } from '../services/locations.service'

export function LocationsPage() {
  const params = useListParams()
  const locations = useFetch(locationsService.list, readLocationParams(params, 9))

  return (
    <div className="page">
      <PageHeader title="Locations">Choose a place to see its lockers.</PageHeader>
      <LocationFilters params={params} />
      <ListStates
        list={locations}
        onReset={params.reset}
        empty={
          <EmptyState title="No locations found" action={<Button onClick={params.reset}>Reset filters</Button>}>
            Check the spelling or choose another city.
          </EmptyState>
        }
      >
        {(items) => (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((location) => (
              <LocationCard key={location.id} location={location} />
            ))}
          </div>
        )}
      </ListStates>
      <Pagination data={locations.data} noun="location" onPage={params.setPage} />
    </div>
  )
}
