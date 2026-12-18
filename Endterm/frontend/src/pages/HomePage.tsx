import { Search } from 'lucide-react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ActiveRentals } from '../components/ActiveRentals'
import { Button, buttonClass } from '../components/Button'
import { SelectField, TextField } from '../components/Field'
import { LocationCard } from '../components/LocationCard'
import { LockerCard } from '../components/LockerCard'
import { LockerWall } from '../components/LockerWall'
import { ErrorState, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { usePageTitle } from '../hooks/usePageTitle'
import { buildQuery } from '../services/api'
import { locationsService } from '../services/locations.service'
import { lockersService } from '../services/lockers.service'
import { rentalsService } from '../services/rentals.service'
import type { Location } from '../types'
import { SIZE_INFO } from '../utils/format'

export function HomePage() {
  usePageTitle('Storage lockers by the hour')
  const { user } = useAuth()
  const locations = useFetch(locationsService.list, { sort_by: 'available_lockers', order: 'desc', page_size: 3 })
  const lockers = useFetch(lockersService.listAvailable, { sort_by: 'hourly_rate', order: 'asc', page_size: 6 })
  const featured = locations.data?.items[0]

  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="page grid items-center gap-10 py-12 lg:grid-cols-[1.15fr_1fr] lg:py-16">
          <div>
            <h1 className="text-3xl sm:text-4xl">Put your bags in a locker and enjoy the day</h1>
            <p className="mt-3 max-w-lg text-muted">
              Rent a storage locker at an airport, railway station or shopping mall. You pay by the hour and see the
              full price before you book.
            </p>
            <SearchForm />
          </div>
          {featured && featured.total_lockers > 0 && <FeaturedWall location={featured} />}
        </div>
      </section>

      {user?.role === 'CUSTOMER' && <CurrentRentals />}

      <section className="page pt-12">
        <SectionTitle title="Locations with the most free lockers" to="/locations" link="All locations" />
        {locations.error && <ErrorState error={locations.error} onRetry={locations.reload} />}
        {locations.loading && !locations.data && <Loading />}
        {locations.data?.items.length === 0 && <p className="text-sm text-muted">No locations have been added yet.</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {locations.data?.items.map((location) => (
            <LocationCard key={location.id} location={location} />
          ))}
        </div>
      </section>

      <section className="page pt-12">
        <SectionTitle title="Available now, lowest price first" to="/lockers?available=true" link="All available lockers" />
        {lockers.error && <ErrorState error={lockers.error} onRetry={lockers.reload} />}
        {lockers.loading && !lockers.data && <Loading />}
        {lockers.data?.items.length === 0 && (
          <p className="text-sm text-muted">No lockers are free at the moment. Please check again later.</p>
        )}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lockers.data?.items.map((locker) => (
            <LockerCard key={locker.id} locker={locker} />
          ))}
        </div>
      </section>

      {!user && (
        <section className="page pt-12">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-xl bg-ink px-6 py-8 text-white sm:px-8">
            <div>
              <h2 className="text-xl">You need an account to rent a locker</h2>
              <p className="mt-1 text-sm text-white/75">
                Sign up with your email, then extend, complete or cancel rentals online.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/signup" className={buttonClass()}>
                Create an account
              </Link>
              <Link to="/login" className="text-sm font-medium underline-offset-4 hover:underline">
                I already have one
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  )
}

function SectionTitle({ title, to, link }: { title: string; to: string; link: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="text-xl">{title}</h2>
      <Link to={to} className="link text-sm">
        {link}
      </Link>
    </div>
  )
}

function SearchForm() {
  const navigate = useNavigate()
  const cities = useFetch(locationsService.cities, null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    navigate(`/lockers${buildQuery({ ...fields, available: 'true' })}`)
  }

  return (
    <form role="search" onSubmit={submit} className="card mt-8 grid items-end gap-3 p-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <TextField label="Where" name="search" type="search" placeholder="Airport, station or mall" />
      </div>
      <SelectField label="City" name="city">
        <option value="">All cities</option>
        {cities.data?.map((city) => (
          <option key={city}>{city}</option>
        ))}
      </SelectField>
      <SelectField label="Size" name="size">
        <option value="">Any size</option>
        {Object.entries(SIZE_INFO).map(([size, { label, fits }]) => (
          <option key={size} value={size}>
            {label}: {fits.toLowerCase()}
          </option>
        ))}
      </SelectField>
      <Button type="submit" className="sm:col-span-2">
        <Search className="size-4" aria-hidden /> Find a locker
      </Button>
    </form>
  )
}

function FeaturedWall({ location }: { location: Location }) {
  const { data } = useFetch(lockersService.list, { location_id: String(location.id), page_size: 12 })
  if (!data) return null
  return (
    <div>
      <LockerWall lockers={data.items} />
      <div className="mt-3 flex flex-wrap justify-between gap-2 text-[13px] text-muted">
        <p>{location.name} right now</p>
        <p className="flex gap-4">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden /> Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber-500" aria-hidden /> Occupied
          </span>
        </p>
      </div>
    </div>
  )
}

/** Logged-in customers see their running rentals directly on the homepage. */
function CurrentRentals() {
  const { data, reload } = useFetch(rentalsService.list, {
    status: 'ACTIVE',
    sort_by: 'end_time',
    order: 'asc',
    page_size: 2,
  })
  if (!data || data.total === 0) return null
  return (
    <section className="page pt-12">
      <SectionTitle title="Your active rentals" to="/my-rentals" link="All my rentals" />
      <ActiveRentals rentals={data.items} onChanged={reload} />
    </section>
  )
}
