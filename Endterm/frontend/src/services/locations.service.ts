import type { Location, LocationInput, LocationParams, Page } from '../types'
import { api } from './api'

export const locationsService = {
  list: (params: LocationParams) => api.get<Page<Location>>('/locations', params),
  cities: () => api.get<string[]>('/locations/cities'),
  get: (id: string | number) => api.get<Location>(`/locations/${encodeURIComponent(id)}`),
  create: (data: LocationInput) => api.post<Location>('/locations', data),
  update: (id: number, data: LocationInput) => api.put<Location>(`/locations/${id}`, data),
  remove: (id: number) => api.delete(`/locations/${id}`),
}
