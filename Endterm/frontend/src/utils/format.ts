import type { LockerSize, RentalStatus } from '../types'

export const MAX_RENTAL_HOURS = 720

export const SIZE_INFO: Record<LockerSize, { label: string; fits: string }> = {
  SMALL: { label: 'Small', fits: 'Backpack or handbag' },
  MEDIUM: { label: 'Medium', fits: 'Cabin suitcase' },
  LARGE: { label: 'Large', fits: 'Two large suitcases' },
}

export const STATUS_LABELS: Record<RentalStatus, string> = {
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
}

const priceFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' })

export const formatPrice = (amount: string | number) => `${priceFormat.format(Number(amount))} ₸`
export const formatDateTime = (value: string) => dateTimeFormat.format(new Date(value))
export const formatDate = (value: string) => dateFormat.format(new Date(value))

/** Preview for the user only: the backend calculates the real total. Uses whole tiyn to avoid float errors. */
export function estimateTotal(hourlyRate: string, hours: number): number {
  return (Math.round(Number(hourlyRate) * 100) * hours) / 100
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** 3 -> "3 hours", 24 -> "1 day", 30 -> "1 day 6 hours" */
export function formatDuration(hours: number): string {
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  return [days && plural(days, 'day'), rest && plural(rest, 'hour')].filter(Boolean).join(' ')
}

/** "2 h 05 min left", or seconds during the last minute */
export function formatTimeLeft(endTime: string, now: number): string {
  const seconds = Math.max(0, Math.floor((new Date(endTime).getTime() - now) / 1000))
  if (seconds === 0) return 'Time is up'
  if (seconds < 60) return `${seconds} s left`
  const minutes = Math.floor(seconds / 60) % 60
  const hours = Math.floor(seconds / 3600) % 24
  const days = Math.floor(seconds / 86400)
  if (days) return `${days} d ${hours} h left`
  if (hours) return `${hours} h ${String(minutes).padStart(2, '0')} min left`
  return `${minutes} min left`
}

// A calendar day in the user's timezone -> exact moment for the API.
// Text that is not a date is passed on unchanged, and the backend answers with a validation error.
function dayToIso(day: string, time: string): string {
  const date = new Date(`${day}T${time}`)
  return Number.isNaN(date.getTime()) ? day : date.toISOString()
}
export const startOfDay = (day: string) => dayToIso(day, '00:00:00')
export const endOfDay = (day: string) => dayToIso(day, '23:59:59.999')
