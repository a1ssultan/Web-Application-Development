import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../services/api'
import { ForbiddenPage } from '../pages/MessagePages'
import type { Role } from '../types'
import { ErrorState, Loading } from './States'

/** Guests go to the login page and come back afterwards. A wrong role sees "Access denied". */
export function ProtectedRoute({ role }: { role?: Role }) {
  const { user, status } = useAuth()
  const { pathname, search } = useLocation()

  if (status === 'loading') return <Loading label="Checking your session" />
  if (status === 'error') {
    const error = new ApiError(0, 'Your session could not be checked because the server did not answer.')
    return (
      <div className="page py-10">
        <ErrorState error={error} onRetry={() => window.location.reload()} />
      </div>
    )
  }
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  if (role && user.role !== role) return <ForbiddenPage />
  return <Outlet />
}

export const AdminRoute = () => <ProtectedRoute role="ADMIN" />
