import { Link } from 'react-router'
import type { Rental } from '../types'
import { formatDateTime, formatPrice } from '../utils/format'
import { LockerDoor } from './LockerDoor'
import { RentalActions } from './RentalActions'
import { TimeLeft } from './TimeLeft'

export function ActiveRentals({ rentals, onChanged }: { rentals: Rental[]; onChanged: () => void }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {rentals.map((rental) => (
        <li key={rental.id} className="card flex gap-4 p-4">
          <div className="h-28 w-20 shrink-0" aria-hidden>
            <LockerDoor locker={{ number: rental.locker.number, is_active: true, is_available: false }} />
          </div>
          <div className="min-w-0 grow">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h3 className="text-base">
                <Link to={`/my-rentals/${rental.id}`} className="hover:text-brand-600 hover:underline">
                  Locker {rental.locker.number}
                </Link>
              </h3>
              <TimeLeft endTime={rental.end_time} onEnd={onChanged} />
            </div>
            <p className="text-sm text-muted">{rental.locker.location.name}</p>
            <p className="mt-1 text-sm">
              Until {formatDateTime(rental.end_time)} · {formatPrice(rental.total_price)}
            </p>
            {rental.note && <p className="mt-1 truncate text-[13px] text-muted">{rental.note}</p>}
            <div className="mt-3">
              <RentalActions rental={rental} onChanged={onChanged} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
