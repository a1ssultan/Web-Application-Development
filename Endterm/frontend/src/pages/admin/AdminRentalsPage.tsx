import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { RentalFilters } from '../../components/RentalFilters'
import { RentalTable } from '../../components/RentalTable'
import { EmptyState, ListStates } from '../../components/States'
import { useFetch } from '../../hooks/useFetch'
import { useListParams } from '../../hooks/useListParams'
import { rentalsService } from '../../services/rentals.service'
import type { RentalStatus } from '../../types'

const ALL_STATUSES: RentalStatus[] = ['ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED']

export function AdminRentalsPage() {
  const params = useListParams()
  const { get } = params
  const rentals = useFetch(rentalsService.list, {
    search: get('search'),
    status: get('status'),
    date_from: get('date_from'),
    date_to: get('date_to'),
    sort_by: get('sort_by'),
    order: get('order'),
    page: get('page'),
    page_size: 15,
  })

  return (
    <div className="page">
      <PageHeader title="Manage rentals" />
      <RentalFilters params={params} statuses={ALL_STATUSES} searchPlaceholder="Locker, location, customer or email" />
      <ListStates
        list={rentals}
        onReset={params.reset}
        empty={<EmptyState title={params.hasFilters ? 'No rentals match these filters' : 'No rentals yet'} />}
      >
        {(items) => <RentalTable rentals={items} basePath="/admin/rentals" onChanged={rentals.reload} />}
      </ListStates>
      <Pagination data={rentals.data} noun="rental" onPage={params.setPage} />
    </div>
  )
}
