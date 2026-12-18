import { NavLink, Outlet } from 'react-router'

const TABS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/lockers', label: 'Lockers' },
  { to: '/admin/locations', label: 'Locations' },
  { to: '/admin/rentals', label: 'Rentals' },
]

export function AdminLayout() {
  return (
    <>
      <div className="border-b border-line bg-white">
        <nav aria-label="Administration" className="page flex gap-6 overflow-x-auto">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `border-b-2 py-3 text-sm font-medium whitespace-nowrap ${
                  isActive ? 'border-brand-600 text-ink' : 'border-transparent text-muted hover:text-ink'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </>
  )
}
