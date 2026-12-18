import { randomBytes } from 'node:crypto'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export interface Account {
  name: string
  email: string
  password: string
}

/** Accounts are random in every run: there are no fixed test credentials. */
export function newAccount(name: string): Account {
  const id = randomBytes(6).toString('hex')
  return { name, email: `${id}@example.com`, password: randomBytes(12).toString('hex') }
}

export function adminAccount(): Account {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD')
  return { name: 'Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
}

export async function signup(page: Page, account: Account) {
  await page.goto('/signup')
  await page.getByLabel('Full name').fill(account.name)
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(account.password)
  await page.getByLabel('Repeat password').fill(account.password)
  await page.getByRole('button', { name: 'Sign up' }).click()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
}

export async function login(page: Page, account: Account) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password').fill(account.password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
}

/** Opens a free locker and rents it through the UI. Returns the API path of the new rental. */
export async function rentFreeLocker(page: Page, hours: string) {
  await page.goto('/lockers?available=true')
  await page.locator('article').first().getByRole('link').click()
  await page.getByRole('button', { name: hours, exact: true }).click()
  await page.getByRole('button', { name: 'Rent locker' }).click()
  await page.waitForURL(/\/my-rentals\/\d+$/)
  return `/api/rentals/${page.url().split('/').pop()}`
}

/** Calls the API directly with the cookies of the browser, like an attacker with developer tools. */
export async function callApi(request: APIRequestContext, method: string, path: string, data?: object) {
  const { cookies } = await request.storageState()
  const csrf = cookies.find((cookie) => cookie.name === 'lockerhub_csrf')?.value ?? ''
  return request.fetch(path, { method, data, headers: { 'X-CSRF-Token': csrf } })
}
