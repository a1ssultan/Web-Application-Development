import { MapPin } from 'lucide-react'
import { Link } from 'react-router'
import type { Locker } from '../types'
import { formatPrice, SIZE_INFO } from '../utils/format'
import { AvailabilityBadge } from './Badges'
import { LockerDoor } from './LockerDoor'

const DOOR_HEIGHT = { SMALL: 'h-14', MEDIUM: 'h-24', LARGE: 'h-32' }

export function LockerCard({ locker }: { locker: Locker }) {
  const size = SIZE_INFO[locker.size]
  return (
    <article className="card relative flex gap-4 p-4 transition-colors hover:border-brand-500">
      {/* The door fills more of the bay for a larger locker */}
      <div className="flex h-32 w-20 shrink-0 items-end rounded-md bg-canvas" aria-hidden>
        <div className={`w-full ${DOOR_HEIGHT[locker.size]}`}>
          <LockerDoor locker={locker} />
        </div>
      </div>
      <div className="flex min-w-0 grow flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base">
            {/* after:inset-0 makes the whole card clickable */}
            <Link to={`/lockers/${locker.id}`} className="after:absolute after:inset-0 after:rounded-xl">
              {size.label} {locker.number}
            </Link>
          </h3>
          <AvailabilityBadge locker={locker} />
        </div>
        <p className="mt-0.5 text-[13px] text-muted">{size.fits}</p>
        <p className="mt-2 flex items-start gap-1.5 text-[13px] text-muted">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {locker.location.name}, {locker.location.city}
          </span>
        </p>
        <p className="mt-auto pt-2">
          <span className="text-lg font-semibold">{formatPrice(locker.hourly_rate)}</span>
          <span className="text-sm text-muted"> per hour</span>
        </p>
      </div>
    </article>
  )
}
