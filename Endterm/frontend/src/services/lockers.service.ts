import type { Locker, LockerInput, LockerParams, Page } from '../types'
import { api } from './api'

export const lockersService = {
  list: (params: LockerParams) => api.get<Page<Locker>>('/lockers', params),
  listAvailable: (params: Omit<LockerParams, 'available'>) => api.get<Page<Locker>>('/lockers/available', params),
  get: (id: string | number) => api.get<Locker>(`/lockers/${encodeURIComponent(id)}`),
  create: (data: LockerInput) => api.post<Locker>('/lockers', data),
  update: (id: number, data: LockerInput) => api.put<Locker>(`/lockers/${id}`, data),
  remove: (id: number) => api.delete(`/lockers/${id}`),
}
