import { Link } from 'react-router'
import type { Locker } from '../types'
import { formatPrice, SIZE_INFO } from '../utils/format'
import { LockerDoor } from './LockerDoor'

const ROWS = { SMALL: 'row-span-1', MEDIUM: 'row-span-2', LARGE: 'row-span-3' }
const ORDER = { LARGE: 0, MEDIUM: 1, SMALL: 2 }

/** Live front view of one location. Every door opens the page of that locker. */
export function LockerWall({ lockers }: { lockers: Locker[] }) {
  const sorted = [...lockers].sort((a, b) => ORDER[a.size] - ORDER[b.size])
  return (
    <ul className="grid auto-rows-[3.75rem] grid-flow-dense grid-cols-4 gap-1.5 rounded-lg bg-steel p-1.5">
      {sorted.map((locker) => (
        <li key={locker.id} className={ROWS[locker.size]}>
          <Link
            to={`/lockers/${locker.id}`}
            aria-label={`Locker ${locker.number}, ${SIZE_INFO[locker.size].label}, ${formatPrice(locker.hourly_rate)} per hour, ${locker.is_available ? 'available' : 'not available'}`}
            className="block h-full rounded-md transition-transform hover:-translate-y-0.5"
          >
            <LockerDoor locker={locker} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
