// Request and response models. They mirror backend/app/schemas.py.

export type Role = 'CUSTOMER' | 'ADMIN'
export type LockerSize = 'SMALL' | 'MEDIUM' | 'LARGE'
export type RentalStatus = 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

/** List parameters come from the URL as text. Empty values are not sent; the backend validates the rest. */
export interface ListParams {
  search?: string
  sort_by?: string
  order?: string
  page?: string
  page_size?: number
}

// ---------- Users ----------

export interface User {
  id: number
  email: string
  full_name: string
  role: Role
  created_at: string
  updated_at: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface SignupRequest extends LoginRequest {
  full_name: string
}

export interface ProfileUpdate {
  full_name?: string
  email?: string
  new_password?: string
  current_password?: string
}

// ---------- Locations ----------

export interface LocationSummary {
  id: number
  name: string
  address: string
  city: string
}

export interface Location extends LocationSummary {
  description: string
  created_at: string
  updated_at: string
  total_lockers: number
  available_lockers: number
  min_hourly_rate: string | null
}

export interface LocationInput {
  name: string
  address: string
  city: string
  description: string
}

export interface LocationParams extends ListParams {
  city?: string
}

// ---------- Lockers ----------

export interface Locker {
  id: number
  number: string
  size: LockerSize
  hourly_rate: string
  is_active: boolean
  is_available: boolean
  created_at: string
  updated_at: string
  location: LocationSummary
}

export interface LockerInput {
  location_id: number
  number: string
  size: LockerSize
  hourly_rate: string
  is_active: boolean
}

export interface LockerParams extends ListParams {
  size?: string
  location_id?: string
  city?: string
  available?: string
  min_price?: string
  max_price?: string
}

// ---------- Rentals ----------

export interface Rental {
  id: number
  status: RentalStatus
  start_time: string
  end_time: string
  ended_at: string | null
  cancellable_until: string
  duration_hours: number
  hourly_rate: string
  total_price: string
  note: string
  locker: {
    id: number
    number: string
    size: LockerSize
    location: LocationSummary
  }
  customer: { id: number; full_name: string; email: string }
}

export interface RentalInput {
  locker_id: number
  duration_hours: number
  note: string
}

export interface RentalUpdate {
  duration_hours: number
  note: string
}

export interface RentalParams extends ListParams {
  status?: string | RentalStatus[]
  /** Calendar days in the user's timezone, YYYY-MM-DD */
  date_from?: string
  date_to?: string
}

// ---------- Admin ----------

export interface Stats {
  total_lockers: number
  available_lockers: number
  occupied_lockers: number
  inactive_lockers: number
  total_locations: number
  total_customers: number
  active_rentals: number
  rentals_last_7_days: number
  total_revenue: string
  busiest_locations: {
    id: number
    name: string
    city: string
    total_lockers: number
    occupied_lockers: number
  }[]
}
