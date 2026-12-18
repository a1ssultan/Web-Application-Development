import type { Locker, RentalStatus } from '../types'
import { STATUS_LABELS } from '../utils/format'

const TONES = {
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  amber: 'border-amber-200 bg-amber-50 text-amber-900',
  blue: 'border-brand-100 bg-brand-50 text-brand-700',
  gray: 'border-line bg-canvas text-muted',
  red: 'border-red-200 bg-red-50 text-red-800',
}

function Badge({ tone, children }: { tone: keyof typeof TONES; children: string }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  )
}

type LockerState = Pick<Locker, 'is_active' | 'is_available'>

export function AvailabilityBadge({ locker }: { locker: LockerState }) {
  if (locker.is_available) return <Badge tone="green">Available</Badge>
  if (!locker.is_active) return <Badge tone="gray">Out of service</Badge>
  return <Badge tone="amber">Occupied</Badge>
}

const STATUS_TONES = { ACTIVE: 'blue', COMPLETED: 'green', EXPIRED: 'amber', CANCELLED: 'gray' } as const

export function StatusBadge({ status }: { status: RentalStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>
}
