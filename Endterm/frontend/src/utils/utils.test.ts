import { endOfDay, estimateTotal, formatDuration, formatPrice, formatTimeLeft, startOfDay } from './format'
import { safeNextPath, validateEmail, validateHours, validatePrice } from './validation'

it('estimates the total without float errors', () => {
  expect(estimateTotal('0.10', 3)).toBe(0.3)
  expect(formatPrice(estimateTotal('350.50', 3))).toBe('1,051.5 ₸')
})

it('formats durations and the remaining time', () => {
  expect(formatDuration(1)).toBe('1 hour')
  expect(formatDuration(30)).toBe('1 day 6 hours')
  const now = Date.parse('2026-01-01T00:00:00Z')
  expect(formatTimeLeft('2026-01-01T02:05:30Z', now)).toBe('2 h 05 min left')
  expect(formatTimeLeft('2026-01-01T00:00:30Z', now)).toBe('30 s left')
  expect(formatTimeLeft('2025-12-31T23:59:59Z', now)).toBe('Time is up')
})

it('converts calendar days to moments', () => {
  expect(new Date(endOfDay('2026-01-01')).getTime() - new Date(startOfDay('2026-01-01')).getTime()).toBe(86_399_999)
  expect(startOfDay('nonsense')).toBe('nonsense')
})

it('validates form values', () => {
  expect(validateEmail('user@example.com')).toBeUndefined()
  expect(validateEmail('user@')).toBeDefined()
  expect(validateHours('720')).toBeUndefined()
  for (const hours of ['0', '721', '1.5', 'abc', '']) expect(validateHours(hours)).toBeDefined()
  expect(validatePrice('199.90')).toBeUndefined()
  for (const price of ['0', '-5', '1.999', 'abc', '1000001']) expect(validatePrice(price)).toBeDefined()
})

it('allows only internal redirects after login', () => {
  expect(safeNextPath('/lockers/5?hours=3')).toBe('/lockers/5?hours=3')
  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '', null]) {
    expect(safeNextPath(next)).toBeNull()
  }
})
