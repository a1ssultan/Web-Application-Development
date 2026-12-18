import { Link } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { RentalTable } from '../../components/RentalTable'
import { ErrorState, Loading } from '../../components/States'
import { useFetch } from '../../hooks/useFetch'
import { rentalsService } from '../../services/rentals.service'
import { systemService } from '../../services/system.service'
import type { Stats } from '../../types'
import { formatPrice } from '../../utils/format'

export function DashboardPage() {
  const stats = useFetch(systemService.adminStats, null)
  const recent = useFetch(rentalsService.list, { page_size: 5 })

  function reload() {
    stats.reload()
    recent.reload()
  }

  return (
    <div className="page">
      <PageHeader title="Dashboard" />
      {stats.error && <ErrorState error={stats.error} onRetry={stats.reload} />}
      {!stats.data && !stats.error && <Loading label="Loading statistics" />}
      {stats.data && (
        <div className="grid gap-4 lg:grid-cols-2">
          <LockerUsage stats={stats.data} />
          <Business stats={stats.data} />
          <BusiestLocations stats={stats.data} />
        </div>
      )}

      <div className="mt-10 mb-3 flex items-baseline justify-between">
        <h2 className="text-lg">Latest rentals</h2>
        <Link to="/admin/rentals" className="link text-sm">
          All rentals
        </Link>
      </div>
      {recent.error && <ErrorState error={recent.error} onRetry={recent.reload} />}
      {recent.data?.items.length === 0 && <p className="text-sm text-muted">Nobody has rented a locker yet.</p>}
      {recent.data && recent.data.items.length > 0 && (
        <RentalTable rentals={recent.data.items} basePath="/admin/rentals" onChanged={reload} />
      )}
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-2xl font-semibold">{value}</dd>
    </div>
  )
}

function LockerUsage({ stats }: { stats: Stats }) {
  const parts = [
    { label: 'Available lockers', value: stats.available_lockers, color: 'bg-emerald-500' },
    { label: 'Occupied lockers', value: stats.occupied_lockers, color: 'bg-amber-500' },
    { label: 'Out of service', value: stats.inactive_lockers, color: 'bg-steel' },
  ]
  return (
    <section className="card p-6">
      <dl>
        <Figure label="Total lockers" value={stats.total_lockers} />
      </dl>
      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-canvas" aria-hidden>
        {parts.map(({ label, value, color }) => value > 0 && <div key={label} className={color} style={{ flexGrow: value }} />)}
      </div>
      <dl className="mt-4 grid gap-2 text-sm">
        {parts.map(({ label, value, color }) => (
          <div key={label} className="flex items-center gap-2">
            <span className={`size-2.5 rounded-full ${color}`} aria-hidden />
            <dt className="grow">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Business({ stats }: { stats: Stats }) {
  return (
    <section className="card p-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-6">
        <Figure label="Active rentals" value={stats.active_rentals} />
        <Figure label="Rentals in the last 7 days" value={stats.rentals_last_7_days} />
        <Figure label="Total locations" value={stats.total_locations} />
        <Figure label="Registered customers" value={stats.total_customers} />
        <Figure label="Revenue, all time" value={formatPrice(stats.total_revenue)} />
      </dl>
    </section>
  )
}

function BusiestLocations({ stats }: { stats: Stats }) {
  if (stats.busiest_locations.length === 0) return null
  return (
    <section className="card p-6 lg:col-span-2">
      <h2 className="text-base">Busiest locations</h2>
      <ul className="mt-4 grid gap-3 text-sm">
        {stats.busiest_locations.map((location) => (
          <li key={location.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[16rem_1fr_auto]">
            <Link to={`/admin/lockers?location_id=${location.id}`} className="link truncate">
              {location.name}
            </Link>
            <div className="order-last col-span-2 h-2 overflow-hidden rounded-full bg-canvas sm:order-none sm:col-span-1" aria-hidden>
              <div
                className="h-full bg-amber-500"
                style={{ width: `${(100 * location.occupied_lockers) / location.total_lockers}%` }}
              />
            </div>
            <span className="tabular-nums">
              {location.occupied_lockers} of {location.total_lockers} occupied
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
