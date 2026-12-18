import type { Locker } from '../types'

const LIGHTS = { free: 'bg-emerald-500', busy: 'bg-amber-500', off: 'bg-steel' }

/** A drawn locker door: vents, number plate and a status light. Fills its container. */
export function LockerDoor({ locker }: { locker: Pick<Locker, 'number' | 'is_active' | 'is_available'> }) {
  const light = locker.is_available ? 'free' : locker.is_active ? 'busy' : 'off'
  return (
    <div
      className={`flex h-full flex-col justify-between rounded-md border border-steel p-2 ${
        locker.is_available ? 'bg-white' : 'bg-canvas text-muted'
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="text-[13px] leading-none font-semibold tabular-nums">{locker.number}</span>
        <span className={`size-2 shrink-0 rounded-full ${LIGHTS[light]}`} aria-hidden />
      </div>
      <div className="grid w-6 gap-[3px]" aria-hidden>
        <span className="h-px bg-steel" />
        <span className="h-px bg-steel" />
      </div>
    </div>
  )
}
