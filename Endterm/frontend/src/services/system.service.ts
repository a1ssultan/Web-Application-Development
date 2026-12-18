import type { Stats } from '../types'
import { api } from './api'

export const systemService = {
  health: () => api.get<{ status: string; database: string }>('/health'),
  adminStats: () => api.get<Stats>('/admin/stats'),
}
