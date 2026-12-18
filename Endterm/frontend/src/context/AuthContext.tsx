import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ApiError, onUnauthorized } from '../services/api'
import { authService } from '../services/auth.service'
import type { LoginRequest, ProfileUpdate, SignupRequest, User } from '../types'

interface AuthState {
  user: User | null
  /** "loading" until the first /auth/me request has finished; "error" if the server did not answer */
  status: 'loading' | 'ready' | 'error'
  login: (data: LoginRequest) => Promise<User>
  signup: (data: SignupRequest) => Promise<User>
  logout: () => Promise<void>
  updateProfile: (data: ProfileUpdate) => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthState['status']>('loading')

  // After a page reload the session cookie is still there, so ask the backend who the user is
  useEffect(() => {
    onUnauthorized(() => setUser(null))
    authService.getCurrentUser().then(
      (current) => {
        setUser(current)
        setStatus('ready')
      },
      () => setStatus('error'),
    )
  }, [])

  const login = useCallback(async (data: LoginRequest) => {
    const loggedIn = await authService.login(data)
    setUser(loggedIn)
    setStatus('ready')
    return loggedIn
  }, [])

  const signup = useCallback(
    async (data: SignupRequest) => {
      await authService.signup(data)
      return login({ email: data.email, password: data.password })
    },
    [login],
  )

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch (error) {
      // 401: the session has already expired, so the user is logged out anyway
      if (!(error instanceof ApiError && error.status === 401)) throw error
    }
    setUser(null)
  }, [])

  const updateProfile = useCallback(async (data: ProfileUpdate) => {
    setUser(await authService.updateProfile(data))
  }, [])

  return <AuthContext value={{ user, status, login, signup, logout, updateProfile }}>{children}</AuthContext>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
