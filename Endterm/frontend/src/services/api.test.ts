import { mockApi, setCsrfCookie } from '../test/utils'
import { api, ApiError, buildQuery, onUnauthorized } from './api'

describe('buildQuery', () => {
  it('skips empty values and repeats arrays', () => {
    expect(buildQuery({ search: 'a b', size: '', page: undefined, status: ['EXPIRED', 'CANCELLED'] })).toBe(
      '?search=a+b&status=EXPIRED&status=CANCELLED',
    )
    expect(buildQuery({ size: '' })).toBe('')
  })
})

describe('requests', () => {
  it('sends the CSRF token only with changes', async () => {
    setCsrfCookie()
    const fetchMock = mockApi({ 'GET /lockers': { body: {} }, 'DELETE /lockers/1': { status: 204 } })
    await api.get('/lockers')
    await api.delete('/lockers/1')
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({})
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({ 'X-CSRF-Token': 'csrf-value' })
  })

  it('converts validation errors to field errors', async () => {
    const detail = [{ type: 'x', loc: ['body', 'email'], msg: 'Value error, not valid' }]
    mockApi({ 'POST /auth/signup': { status: 422, body: { detail } } })
    const error = (await api.post('/auth/signup', {}).catch((reason) => reason)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.fieldErrors).toEqual({ email: 'not valid' })
  })

  it('reports an expired session, but not a failed login', async () => {
    const expired = vi.fn()
    onUnauthorized(expired)
    mockApi({
      'POST /auth/login': { status: 401, body: { detail: 'Incorrect email or password' } },
      'GET /rentals': { status: 401, body: { detail: 'Not authenticated' } },
    })
    await expect(api.post('/auth/login', {})).rejects.toThrow('Incorrect email or password')
    expect(expired).not.toHaveBeenCalled()
    await expect(api.get('/rentals')).rejects.toThrow('Not authenticated')
    expect(expired).toHaveBeenCalledOnce()
  })

  it('explains network failures', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('failed')))
    await expect(api.get('/lockers')).rejects.toThrow('Cannot reach the server')
  })
})
