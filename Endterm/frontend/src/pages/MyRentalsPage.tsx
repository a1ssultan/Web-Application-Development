import { Link } from 'react-router'
import { ActiveRentals } from '../components/ActiveRentals'
import { Button, buttonClass } from '../components/Button'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { RentalFilters } from '../components/RentalFilters'
import { RentalTable } from '../components/RentalTable'
import { EmptyState, ErrorState, ListStates, Loading } from '../components/States'
import { useFetch } from '../hooks/useFetch'
import { useListParams } from '../hooks/useListParams'
import { rentalsService } from '../services/rentals.service'
import type { RentalStatus } from '../types'

const FINISHED: RentalStatus[] = ['COMPLETED', 'EXPIRED', 'CANCELLED']

export function MyRentalsPage() {
  const params = useListParams()
  const { get } = params
  const active = useFetch(rentalsService.list, {
    status: 'ACTIVE',
    sort_by: 'end_time',
    order: 'asc',
    page_size: 100,
  })
  const history = useFetch(rentalsService.list, {
    search: get('search'),
    status: get('status') || FINISHED,
    date_from: get('date_from'),
    date_to: get('date_to'),
    sort_by: get('sort_by'),
    order: get('order'),
    page: get('page'),
    page_size: 10,
  })

  function reloadAll() {
    active.reload()
    history.reload()
  }

  return (
    <div className="page">
      <PageHeader
        title="My rentals"
        action={
          <Link to="/lockers?available=true" className={buttonClass()}>
            Rent a locker
          </Link>
        }
      />

      <h2 className="mb-3 text-lg">Active</h2>
      {active.error && <ErrorState error={active.error} onRetry={active.reload} />}
      {!active.data && !active.error && <Loading />}
      {active.data?.items.length === 0 && <EmptyState title="You have no active rentals" />}
      {active.data && <ActiveRentals rentals={active.data.items} onChanged={reloadAll} />}

      <h2 className="mt-10 mb-3 text-lg">History</h2>
      <RentalFilters params={params} statuses={FINISHED} searchPlaceholder="Locker number or location" />
      <ListStates
        list={history}
        onReset={params.reset}
        empty={
          params.hasFilters ? (
            <EmptyState title="No rentals match these filters" action={<Button onClick={params.reset}>Reset filters</Button>} />
          ) : (
            <EmptyState title="No finished rentals yet">Completed and cancelled rentals will appear here.</EmptyState>
          )
        }
      >
        {(items) => <RentalTable rentals={items} basePath="/my-rentals" />}
      </ListStates>
      <Pagination data={history.data} noun="rental" onPage={params.setPage} />
    </div>
  )
}
