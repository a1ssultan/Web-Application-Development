import { Link } from 'react-router'
import type { Location } from '../types'
import { formatPrice } from '../utils/format'

export function LocationCard({ location }: { location: Location }) {
  return (
    <article className="card relative flex flex-col p-5 transition-colors hover:border-brand-500">
      <p className="text-[13px] text-muted">{location.city}</p>
      <h3 className="mt-0.5 text-base">
        <Link to={`/lockers?location_id=${location.id}`} className="after:absolute after:inset-0 after:rounded-xl">
          {location.name}
        </Link>
      </h3>
      <p className="mt-1 text-[13px] text-muted">{location.address}</p>
      {location.description && <p className="mt-3 line-clamp-3 text-sm">{location.description}</p>}
      <p className="mt-auto flex flex-wrap justify-between gap-2 pt-4 text-sm">
        <span>
          <strong className="font-semibold">{location.available_lockers}</strong> of {location.total_lockers} lockers
          available
        </span>
        {location.min_hourly_rate && (
          <span className="text-muted">from {formatPrice(location.min_hourly_rate)} per hour</span>
        )}
      </p>
    </article>
  )
}
