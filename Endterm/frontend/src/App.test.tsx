import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { customer, locker, mockApi, pageOf, renderApp, setCsrfCookie } from './test/utils'

const CATALOG = {
  'GET /health': { body: { status: 'ok', database: 'connected' } },
  'GET /locations': { body: pageOf([]) },
  'GET /locations/cities': { body: ['Almaty', 'Astana'] },
  'GET /lockers': { body: pageOf([locker], { total: 30, page: 2, total_pages: 3 }) },
  'GET /lockers/5': { body: locker },
  'GET /rentals': { body: pageOf([]) },
}
const url = () => screen.getByTestId('url').textContent

describe('locker catalog', () => {
  it('restores search, filters, sorting and page from the URL', async () => {
    const fetchMock = mockApi(CATALOG)
    renderApp('/lockers?search=airport&size=LARGE&city=Almaty&sort_by=hourly_rate&order=asc&page=2')

    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(screen.getByLabelText('Search')).toHaveValue('airport')
    expect(screen.getByLabelText('Size')).toHaveValue('LARGE')
    expect(screen.getByLabelText('City')).toHaveValue('Almaty')
    expect(screen.getByLabelText('Sort by')).toHaveValue('hourly_rate:asc')

    const request = fetchMock.mock.calls.map(([address]) => address).find((address) => address.startsWith('/api/lockers?'))
    expect(request).toBe(
      '/api/lockers?search=airport&size=LARGE&city=Almaty&sort_by=hourly_rate&order=asc&page=2&page_size=12',
    )
  })

  it('writes changes to the URL and starts again from page 1', async () => {
    mockApi(CATALOG)
    renderApp('/lockers?page=2')
    await userEvent.selectOptions(await screen.findByLabelText('Size'), 'SMALL')
    expect(url()).toBe('/lockers?size=SMALL')
    await userEvent.type(screen.getByLabelText('Search'), 'A-1')
    await waitFor(() => expect(url()).toBe('/lockers?size=SMALL&search=A-1'))
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }))
    expect(url()).toBe('/lockers?size=SMALL&search=A-1&page=3')
  })

  it('shows empty and error states', async () => {
    mockApi({ ...CATALOG, 'GET /lockers': { body: pageOf([]) } })
    const { unmount } = renderApp('/lockers?search=zzz')
    expect(await screen.findByText('No lockers match these filters')).toBeInTheDocument()
    unmount()

    mockApi({ ...CATALOG, 'GET /lockers': { status: 500, body: {} } })
    renderApp('/lockers')
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded')
  })
})

describe('locker details', () => {
  it('shows the estimated total and a login link that returns to the same page for guests', async () => {
    mockApi(CATALOG)
    renderApp('/lockers/5')
    await userEvent.click(await screen.findByRole('button', { name: '1 day' }))
    expect(screen.getByTestId('estimated-total')).toHaveTextContent('8,412 ₸')
    expect(screen.queryByRole('button', { name: 'Rent locker' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in to rent' })).toHaveAttribute(
      'href',
      '/login?next=%2Flockers%2F5%3Fhours%3D24',
    )
  })

  it('shows the conflict message when another customer was faster', async () => {
    setCsrfCookie()
    mockApi({
      ...CATALOG,
      'GET /auth/me': { body: customer },
      'POST /rentals': { status: 409, body: { detail: 'Locker is already occupied' } },
    })
    renderApp('/lockers/5')
    await userEvent.click(await screen.findByRole('button', { name: 'Rent locker' }))
    expect(await screen.findByText('Locker is already occupied')).toBeInTheDocument()
  })
})

describe('protected routes', () => {
  it('sends guests to login and remembers the address', async () => {
    mockApi(CATALOG)
    renderApp('/my-rentals?status=EXPIRED')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(url()).toBe('/login?next=%2Fmy-rentals%3Fstatus%3DEXPIRED')
  })

  it('keeps the session after a reload and hides admin pages from customers', async () => {
    setCsrfCookie()
    mockApi({ ...CATALOG, 'GET /auth/me': { body: customer } })
    renderApp('/admin')
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument()
    const menu = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(menu.getByRole('link', { name: 'My rentals' })).toBeInTheDocument()
    expect(menu.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument()
  })

  it('shows 404 for unknown addresses', async () => {
    mockApi(CATALOG)
    renderApp('/nothing/here')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})

it('validates the signup form before sending it', async () => {
  const fetchMock = mockApi(CATALOG)
  renderApp('/signup')
  await userEvent.type(await screen.findByLabelText('Email'), 'wrong')
  await userEvent.type(screen.getByLabelText('Password'), 'short')
  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }))
  expect(screen.getByText('Full name is required')).toBeInTheDocument()
  expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
  expect(screen.getByText('Passwords do not match')).toBeInTheDocument()
  expect(fetchMock.mock.calls.some(([address]) => address.includes('/auth/signup'))).toBe(false)
})
