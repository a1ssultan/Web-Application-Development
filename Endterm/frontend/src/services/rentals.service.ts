import type { Page, Rental, RentalInput, RentalParams, RentalUpdate } from '../types'
import { endOfDay, startOfDay } from '../utils/format'
import { api } from './api'

export const rentalsService = {
  /** Customers receive their own rentals, administrators receive all of them. */
  list: ({ date_from, date_to, ...params }: RentalParams) =>
    api.get<Page<Rental>>('/rentals', {
      ...params,
      date_from: date_from && startOfDay(date_from),
      date_to: date_to && endOfDay(date_to),
    }),
  get: (id: string | number) => api.get<Rental>(`/rentals/${encodeURIComponent(id)}`),
  create: (data: RentalInput) => api.post<Rental>('/rentals', data),
  update: (id: number, data: RentalUpdate) => api.put<Rental>(`/rentals/${id}`, data),
  complete: (id: number) => api.post<Rental>(`/rentals/${id}/complete`),
  cancel: (id: number) => api.delete(`/rentals/${id}`),
}
