import { MAX_RENTAL_HOURS } from './format'

// Each function returns an error message, or undefined when the value is valid.
// The backend repeats every check: these only give faster feedback.

export type FormErrors = Record<string, string | undefined>

export const hasErrors = (errors: FormErrors) => Object.values(errors).some(Boolean)

export const required = (value: string, label: string) => (value.trim() ? undefined : `${label} is required`)

export const validateEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? undefined : 'Enter a valid email address'

export const validatePassword = (value: string) =>
  value.length >= 8 && value.length <= 128 ? undefined : 'Password must have 8 to 128 characters'

export function validatePrice(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return 'Enter a price with at most 2 decimal places'
  if (Number(value) <= 0) return 'Price must be greater than 0'
  if (Number(value) > 1_000_000) return 'Price cannot be greater than 1,000,000'
}

export function validateHours(value: string, min = 1) {
  const hours = Number(value)
  if (!Number.isInteger(hours) || hours < min || hours > MAX_RENTAL_HOURS) {
    return `Enter a whole number of hours from ${min} to ${MAX_RENTAL_HOURS}`
  }
}

/** Only paths inside this site are allowed, so a link cannot send the user elsewhere after login. */
export const safeNextPath = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null)
