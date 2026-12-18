import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { StatusBadge } from '../components/Badges'
import { RentalActions } from '../components/RentalActions'
import { ErrorState, Loading } from '../components/States'
import { TimeLeft } from '../components/TimeLeft'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { usePageTitle } from '../hooks/usePageTitle'
import { rentalsService } from '../services/rentals.service'
import { formatDateTime, formatDuration, formatPrice, SIZE_INFO } from '../utils/format'
import { ForbiddenPage, NotFoundPage } from './MessagePages'

/** Used at /my-rentals/:id and /admin/rentals/:id. */
export function RentalDetailsPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { data: rental, error, reload } = useFetch(rentalsService.get, id)
  usePageTitle(rental ? `Rental ${rental.id}` : 'Rental')

  if (error?.status === 403) return <ForbiddenPage />
  if (error && [404, 422].includes(error.status)) return <NotFoundPage />

  const isAdmin = user?.role === 'ADMIN'
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link to={isAdmin ? '/admin/rentals' : '/my-rentals'} className="link inline-flex items-center gap-1.5 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> {isAdmin ? 'All rentals' : 'My rentals'}
      </Link>
      {error && <ErrorState error={error} onRetry={reload} />}
      {!rental && !error && <Loading label="Loading rental" />}
      {rental && (
        <article className="card mt-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-6">
            <div>
              <h1 className="text-xl">Locker {rental.locker.number}</h1>
              <p className="text-sm text-muted">Rental no. {rental.id}</p>
            </div>
            <StatusBadge status={rental.status} />
          </header>
          <dl className="grid gap-x-6 gap-y-4 p-6 text-sm sm:grid-cols-2">
            {rental.status === 'ACTIVE' && (
              <Item term="Remaining time">
                <TimeLeft endTime={rental.end_time} onEnd={reload} />
              </Item>
            )}
            <Item term="Location">
              {rental.locker.location.name}
              <br />
              {rental.locker.location.address}, {rental.locker.location.city}
            </Item>
            <Item term="Locker size">{SIZE_INFO[rental.locker.size].label}</Item>
            <Item term="Started">{formatDateTime(rental.start_time)}</Item>
            <Item term="Booked until">{formatDateTime(rental.end_time)}</Item>
            {rental.ended_at && <Item term="Finished">{formatDateTime(rental.ended_at)}</Item>}
            <Item term="Price">
              {formatDuration(rental.duration_hours)} at {formatPrice(rental.hourly_rate)} per hour
            </Item>
            <Item term="Total">
              <strong className="text-base">
                {rental.status === 'CANCELLED' ? 'Not charged' : formatPrice(rental.total_price)}
              </strong>
            </Item>
            {isAdmin && (
              <Item term="Customer">
                {rental.customer.full_name}
                <br />
                {rental.customer.email}
              </Item>
            )}
            {rental.note && <Item term="Note">{rental.note}</Item>}
          </dl>
          <footer className="border-t border-line p-6">
            {rental.status === 'ACTIVE' ? (
              <RentalActions rental={rental} onChanged={reload} />
            ) : (
              <Link to={`/lockers/${rental.locker.id}`} className="link text-sm">
                View this locker
              </Link>
            )}
          </footer>
        </article>
      )}
    </div>
  )
}

function Item({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{term}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  )
}
