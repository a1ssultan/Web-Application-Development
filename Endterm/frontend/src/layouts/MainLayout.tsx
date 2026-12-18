import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Button, buttonClass } from '../components/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useFetch } from '../hooks/useFetch'
import type { ApiError } from '../services/api'
import { systemService } from '../services/system.service'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-muted hover:text-ink'}`

function Header() {
  const { user, status, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  async function handleLogout() {
    close()
    navigate('/')
    try {
      await logout()
      toast.success('You are logged out')
    } catch (error) {
      toast.error((error as ApiError).message)
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="page flex min-h-16 flex-wrap items-center gap-x-6">
        <Link to="/" onClick={close} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <img src="/favicon.svg" alt="" className="size-7" />
          LockerHub
        </Link>
        <button
          type="button"
          className="ml-auto rounded-md p-2 md:hidden"
          aria-expanded={open}
          aria-controls="main-menu"
          aria-label="Menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
        <div
          id="main-menu"
          className={`${open ? 'flex' : 'hidden'} w-full flex-col gap-1 pb-4 md:flex md:w-auto md:grow md:flex-row md:items-center md:justify-between md:pb-0`}
        >
          <nav aria-label="Main" className="flex flex-col gap-1 md:flex-row" onClick={close}>
            <NavLink to="/lockers" className={navClass}>
              Lockers
            </NavLink>
            <NavLink to="/locations" className={navClass}>
              Locations
            </NavLink>
            {user?.role === 'CUSTOMER' && (
              <NavLink to="/my-rentals" className={navClass}>
                My rentals
              </NavLink>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" className={navClass}>
                Administration
              </NavLink>
            )}
          </nav>
          {status !== 'loading' && (
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              {user ? (
                <>
                  <NavLink to="/profile" onClick={close} className={navClass}>
                    <span className="block max-w-48 truncate">{user.full_name}</span>
                  </NavLink>
                  <Button variant="secondary" size="sm" onClick={handleLogout}>
                    Log out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={close} className={buttonClass('secondary', 'sm')}>
                    Log in
                  </Link>
                  <Link to="/signup" onClick={close} className={buttonClass('primary', 'sm')}>
                    Sign up
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

function ServiceStatus() {
  const { data, error } = useFetch(systemService.health, null)
  if (!data && !error) return null
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`size-2 rounded-full ${data ? 'bg-emerald-500' : 'bg-red-600'}`} aria-hidden />
      {data ? 'Service is running' : 'Service is not available'}
    </span>
  )
}

export function MainLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:p-3">
        Skip to content
      </a>
      <Header />
      <main id="content" className="grow pb-16">
        <Outlet />
      </main>
      <footer className="border-t border-line bg-white">
        <div className="page flex flex-wrap items-center justify-between gap-3 py-6 text-[13px] text-muted">
          <p>LockerHub is a university project. Locations and prices are sample data.</p>
          <ServiceStatus />
        </div>
      </footer>
    </div>
  )
}
