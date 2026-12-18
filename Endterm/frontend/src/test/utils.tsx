import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { vi } from 'vitest'
import { App } from '../App'
import { AuthProvider } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'
import type { Locker, Page, User } from '../types'

export const customer: User = {
  id: 1,
  email: 'user@example.com',
  full_name: 'Test Customer',
  role: 'CUSTOMER',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

export const locker: Locker = {
  id: 5,
  number: 'A-105',
  size: 'MEDIUM',
  hourly_rate: '350.50',
  is_active: true,
  is_available: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  location: { id: 1, name: 'Airport', address: 'Street 1', city: 'Almaty' },
}

export const pageOf = <T,>(items: T[], extra: Partial<Page<T>> = {}): Page<T> => ({
  items,
  total: items.length,
  page: 1,
  page_size: 12,
  total_pages: 1,
  ...extra,
})

/** Replaces the network only. Keys look like "GET /lockers"; the query string is ignored when matching. */
export function mockApi(routes: Record<string, { status?: number; body?: unknown }>) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = url.replace(/^\/api/, '').split('?')[0]
    const route = routes[`${init.method} ${path}`] ?? { status: 404, body: { detail: `No mock for ${path}` } }
    const status = route.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(route.body), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Pretend that the browser has a session. */
export const setCsrfCookie = () => {
  document.cookie = 'lockerhub_csrf=csrf-value'
}

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output data-testid="url">{pathname + search}</output>
}

export function renderApp(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ToastProvider>
        <AuthProvider>
          <App />
          <CurrentUrl />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}
