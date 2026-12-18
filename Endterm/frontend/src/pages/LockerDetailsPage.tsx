import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { AvailabilityBadge } from '../components/Badges'
import { Button, buttonClass } from '../components/Button'
import { TextField } from '../components/Field'
import { LockerDoor } from '../components/LockerDoor'
import { FormError } from '../components/Modal'
import { ErrorState, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useFetch } from '../hooks/useFetch'
import { useListParams } from '../hooks/useListParams'
import { usePageTitle } from '../hooks/usePageTitle'
import type { ApiError } from '../services/api'
import { locationsService } from '../services/locations.service'
import { lockersService } from '../services/lockers.service'
import { rentalsService } from '../services/rentals.service'
import type { Locker } from '../types'
import { estimateTotal, formatDuration, formatPrice, plural, SIZE_INFO } from '../utils/format'
import { validateHours } from '../utils/validation'
import { NotFoundPage } from './MessagePages'

const DURATIONS = [1, 3, 6, 12, 24, 72, 168]
const DOOR_HEIGHT = { SMALL: 'h-28', MEDIUM: 'h-48', LARGE: 'h-72' }

export function LockerDetailsPage() {
  const { id = '' } = useParams()
  const { data: locker, error, reload } = useFetch(lockersService.get, id)
  usePageTitle(locker ? `Locker ${locker.number}` : 'Locker')

  if (error && [404, 422].includes(error.status)) return <NotFoundPage />
  if (error) {
    return (
      <div className="page py-10">
        <ErrorState error={error} onRetry={reload} />
      </div>
    )
  }
  if (!locker) return <Loading label="Loading locker" />

  const { location } = locker
  const size = SIZE_INFO[locker.size]
  return (
    <div className="page py-8">
      <Link to="/lockers" className="link inline-flex items-center gap-1.5 text-sm">
        <ArrowLeft className="size-4" aria-hidden /> All lockers
      </Link>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="grid gap-8 sm:grid-cols-[11rem_1fr]">
          <div className="flex h-72 items-end border-b-4 border-steel pb-1" aria-hidden>
            <div className={`w-44 ${DOOR_HEIGHT[locker.size]}`}>
              <LockerDoor locker={locker} />
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl">Locker {locker.number}</h1>
              <AvailabilityBadge locker={locker} />
            </div>
            <dl className="mt-6 grid gap-4 text-sm">
              <Detail term="Size">
                {size.label}. Fits: {size.fits.toLowerCase()}
              </Detail>
              <Detail term="Price">{formatPrice(locker.hourly_rate)} per hour</Detail>
              <Detail term="Location">
                <Link to={`/lockers?location_id=${location.id}`} className="link">
                  {location.name}
                </Link>
              </Detail>
              <Detail term="Address">
                {location.address}, {location.city}
              </Detail>
              <LocationDetails id={location.id} />
            </dl>
          </div>
        </div>
        <RentPanel locker={locker} onConflict={reload} />
      </div>
    </div>
  )
}

function LocationDetails({ id }: { id: number }) {
  const { data } = useFetch(locationsService.get, id)
  if (!data) return null
  return (
    <>
      {data.description && <Detail term="Directions">{data.description}</Detail>}
      <Detail term="At this place">
        {data.available_lockers} of {plural(data.total_lockers, 'locker')} available
      </Detail>
    </>
  )
}

function Detail({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-3">
      <dt className="text-muted">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function RentPanel({ locker, onConflict }: { locker: Locker; onConflict: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { get, update } = useListParams()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // The chosen duration is kept in the URL, so it survives reload and the login page
  const hours = get('hours') || '3'
  const hoursError = validateHours(hours)
  const setHours = (value: string) => update({ hours: value }, { replace: true })

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (hoursError) return
    setBusy(true)
    setError('')
    try {
      const rental = await rentalsService.create({ locker_id: locker.id, duration_hours: Number(hours), note })
      toast.success(`Locker ${locker.number} is yours for ${formatDuration(rental.duration_hours)}`)
      navigate(`/my-rentals/${rental.id}`)
    } catch (reason) {
      const apiError = reason as ApiError
      setError(apiError.message)
      setBusy(false)
      if (apiError.status === 409) onConflict() // someone else was faster: show the new availability
    }
  }

  if (!locker.is_available) {
    return (
      <aside className="card p-6">
        <h2 className="text-lg">{locker.is_active ? 'This locker is occupied' : 'This locker is out of service'}</h2>
        <p className="mt-1 text-sm text-muted">Other lockers may be free at the same location.</p>
        {error && <FormError message={error} />}
        <Link
          to={`/lockers?location_id=${locker.location.id}&available=true`}
          className={`${buttonClass('secondary')} mt-4 w-full`}
        >
          See available lockers here
        </Link>
      </aside>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-5 p-6">
      <h2 className="text-lg">Rent this locker</h2>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">How long do you need it?</legend>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={hours === String(option)}
              onClick={() => setHours(String(option))}
              className="h-9 rounded-lg border border-steel px-3 text-[13px] font-medium hover:bg-canvas aria-pressed:border-brand-600 aria-pressed:bg-brand-50 aria-pressed:text-brand-700"
            >
              {formatDuration(option)}
            </button>
          ))}
        </div>
      </fieldset>
      <TextField
        label="Hours"
        type="number"
        min={1}
        max={720}
        value={hours}
        error={hoursError}
        onChange={(event) => setHours(event.target.value)}
      />
      {user?.role === 'CUSTOMER' && (
        <TextField
          label="Note (optional)"
          placeholder="What is inside, for your own reference"
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      )}
      <div className="flex items-baseline justify-between border-t border-line pt-4">
        <span className="text-sm text-muted">Estimated total</span>
        <span className="text-2xl font-semibold" data-testid="estimated-total">
          {hoursError ? '–' : formatPrice(estimateTotal(locker.hourly_rate, Number(hours)))}
        </span>
      </div>
      {error && <FormError message={error} />}

      {!user && (
        <div className="grid gap-3">
          <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className={buttonClass()}>
            Log in to rent
          </Link>
          <p className="text-center text-sm text-muted">
            New here?{' '}
            <Link to={`/signup?next=${encodeURIComponent(pathname + search)}`} className="link">
              Create an account
            </Link>
          </p>
        </div>
      )}
      {user?.role === 'CUSTOMER' && (
        <div className="grid gap-3">
          <Button type="submit" loading={busy} disabled={Boolean(hoursError)}>
            Rent locker
          </Button>
          <p className="text-center text-[13px] text-muted">Free cancellation during the first 15 minutes</p>
        </div>
      )}
      {user?.role === 'ADMIN' && (
        <p className="text-sm text-muted">
          Administrators cannot rent lockers.{' '}
          <Link to={`/admin/lockers?search=${encodeURIComponent(locker.number)}`} className="link">
            Manage this locker
          </Link>
        </p>
      )}
    </form>
  )
}
