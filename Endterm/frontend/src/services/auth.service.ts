import type { LoginRequest, ProfileUpdate, SignupRequest, User } from '../types'
import { api, ApiError, hasSessionCookie } from './api'

export const authService = {
  signup: (data: SignupRequest) => api.post<User>('/auth/signup', data),
  login: (data: LoginRequest) => api.post<User>('/auth/login', data),
  logout: () => api.post<void>('/auth/logout'),
  updateProfile: (data: ProfileUpdate) => api.patch<User>('/auth/me', data),

  /** Restores the user after a page reload. Returns null for guests. */
  async getCurrentUser(): Promise<User | null> {
    if (!hasSessionCookie()) return null
    try {
      return await api.get<User>('/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
}
