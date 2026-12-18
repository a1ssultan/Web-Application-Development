// The only file that makes HTTP requests. Services build on the four helpers at the bottom.

const BASE_URL = '/api'
const CSRF_COOKIE = 'lockerhub_csrf'

export class ApiError extends Error {
  status: number
  /** Messages from 422 responses, by field name */
  fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type QueryValue = string | number | undefined | string[]

export function buildQuery(params: object): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params) as [string, QueryValue][]) {
    if (Array.isArray(value)) value.forEach((item) => query.append(name, item))
    else if (value !== undefined && value !== '') query.set(name, String(value))
  }
  const text = query.toString()
  return text && `?${text}`
}

function readCsrfToken(): string | undefined {
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(`${CSRF_COOKIE}=`))
  return cookie?.slice(CSRF_COOKIE.length + 1)
}

/** The session cookie is HttpOnly, but the CSRF cookie next to it shows that the user has logged in. */
export const hasSessionCookie = () => readCsrfToken() !== undefined

let handleUnauthorized = () => {}

/** AuthContext registers a callback that runs when the session has expired. */
export function onUnauthorized(callback: () => void) {
  handleUnauthorized = callback
}

async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => null)
  const detail = (body as { detail?: unknown } | null)?.detail

  if (typeof detail === 'string') return new ApiError(response.status, detail)
  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {}
    for (const { loc, msg } of detail as { loc: (string | number)[]; msg: string }[]) {
      fieldErrors[String(loc[1] ?? loc[0])] = msg.replace(/^Value error, /, '')
    }
    const summary = Object.entries(fieldErrors).map(([field, message]) => `${field}: ${message}`)
    return new ApiError(response.status, summary.join('. '), fieldErrors)
  }
  if (response.status === 429) return new ApiError(429, 'Too many attempts. Wait a few seconds and try again.')
  return new ApiError(response.status, 'The server is not available right now. Please try again.')
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const csrfToken = readCsrfToken()
  if (csrfToken && method !== 'GET') headers['X-CSRF-Token'] = csrfToken

  let response: Response
  try {
    // The browser attaches the session cookie by itself: frontend and API share one origin
    response = await fetch(BASE_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') handleUnauthorized()
    throw await toApiError(response)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

export const api = {
  get: <T>(path: string, params: object = {}) => request<T>('GET', path + buildQuery(params)),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
