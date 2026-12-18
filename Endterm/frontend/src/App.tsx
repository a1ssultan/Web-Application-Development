import { Route, Routes } from 'react-router'
import { AdminRoute, ProtectedRoute } from './components/ProtectedRoute'
import { AdminLayout } from './layouts/AdminLayout'
import { MainLayout } from './layouts/MainLayout'
import { AdminLocationsPage } from './pages/admin/AdminLocationsPage'
import { AdminLockersPage } from './pages/admin/AdminLockersPage'
import { AdminRentalsPage } from './pages/admin/AdminRentalsPage'
import { DashboardPage } from './pages/admin/DashboardPage'
import { HomePage } from './pages/HomePage'
import { LocationsPage } from './pages/LocationsPage'
import { LockerDetailsPage } from './pages/LockerDetailsPage'
import { LockersPage } from './pages/LockersPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/MessagePages'
import { MyRentalsPage } from './pages/MyRentalsPage'
import { ProfilePage } from './pages/ProfilePage'
import { RentalDetailsPage } from './pages/RentalDetailsPage'
import { SignupPage } from './pages/SignupPage'

export function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="lockers" element={<LockersPage />} />
        <Route path="lockers/:id" element={<LockerDetailsPage />} />
        <Route path="locations" element={<LocationsPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route element={<ProtectedRoute role="CUSTOMER" />}>
          <Route path="my-rentals" element={<MyRentalsPage />} />
          <Route path="my-rentals/:id" element={<RentalDetailsPage />} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="lockers" element={<AdminLockersPage />} />
            <Route path="locations" element={<AdminLocationsPage />} />
            <Route path="rentals" element={<AdminRentalsPage />} />
            <Route path="rentals/:id" element={<RentalDetailsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
