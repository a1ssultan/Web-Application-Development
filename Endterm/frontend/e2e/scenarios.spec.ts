import { expect, test } from '@playwright/test'
import { adminAccount, callApi, login, newAccount, rentFreeLocker, signup } from './helpers'

test('1. guest browses with filters, reloads and must log in to rent', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Lockers' }).click()
  // The homepage search form has the same labels, so wait until the catalog is open
  await expect(page.getByRole('heading', { name: 'Lockers', level: 1 })).toBeVisible()

  await page.getByLabel('Size').selectOption('SMALL')
  await page.getByLabel('City').selectOption('Almaty')
  await page.getByLabel('Sort by').selectOption('hourly_rate:asc')
  await page.getByLabel('Search').fill('-10')
  await expect(page).toHaveURL(/search=-10/)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  const url = page.url()
  expect(url).toContain('size=SMALL&city=Almaty&sort_by=hourly_rate&order=asc&search=-10&page=2')
  const cards = await page.locator('article h3').allTextContents()

  await page.reload()
  await expect(page).toHaveURL(url)
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await expect(page.getByLabel('Size')).toHaveValue('SMALL')
  await expect(page.getByLabel('City')).toHaveValue('Almaty')
  await expect(page.getByLabel('Sort by')).toHaveValue('hourly_rate:asc')
  await expect(page.getByLabel('Search')).toHaveValue('-10')
  expect(await page.locator('article h3').allTextContents()).toEqual(cards)

  await page.goBack()
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await page.goForward()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()

  // Renting requires an account
  await page.goto('/lockers?available=true')
  await page.locator('article').first().getByRole('link').click()
  await expect(page.getByRole('button', { name: 'Rent locker' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Log in to rent' }).click()
  await expect(page).toHaveURL(/\/login\?next=%2Flockers%2F\d+/)
  await page.goto('/my-rentals')
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
})

test('2. customer signs up, rents, extends, completes, cancels and logs out', async ({ page }) => {
  const account = newAccount('Aliya Customer')
  await signup(page, account)
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByText('You are logged out')).toBeVisible()
  await login(page, account)

  // Rent
  const rental = await rentFreeLocker(page, '3 hours')
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('Locker ', '')
  await page.getByRole('link', { name: 'View this locker' }).or(page.getByRole('link', { name: 'My rentals' }).last()).click()
  await expect(page.getByRole('heading', { name: `Locker ${number}` })).toBeVisible()
  await expect(page.getByText(/2 h 59 min left|3 h 00 min left/)).toBeVisible()

  // Extend (update)
  await page.getByRole('button', { name: 'Extend' }).click()
  await page.getByLabel('Total duration, hours').fill('5')
  await page.getByLabel('Note').fill('Blue suitcase')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Blue suitcase')).toBeVisible()
  await expect(page.getByText(/4 h 59 min left|5 h 00 min left/)).toBeVisible()

  // Occupied lockers are not offered to others
  await page.goto(`/lockers?search=${number}`)
  await expect(page.locator('article').getByText('Occupied')).toBeVisible()

  // Complete: the locker becomes available again
  await page.goto('/my-rentals')
  await page.getByRole('button', { name: 'Complete' }).click()
  await page.getByRole('button', { name: 'Complete rental' }).click()
  await expect(page.getByText('You have no active rentals')).toBeVisible()
  await expect(page.getByRole('row', { name: number }).getByText('Completed')).toBeVisible()
  await page.goto(`/lockers?search=${number}`)
  await expect(page.locator('article').getByText('Available')).toBeVisible()

  // Cancel a second rental
  await rentFreeLocker(page, '1 hour')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Cancel rental' }).click()
  await expect(page.getByText('Not charged')).toBeVisible()

  // Edit the profile; the session survives a reload
  await page.goto('/profile')
  await page.getByLabel('Full name').fill('Aliya Renamed')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Profile updated')).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByLabel('Full name')).toHaveValue('Aliya Renamed')

  // Log out: pages and endpoints are closed, also for a copied session cookie
  const oldCookies = await page.context().cookies()
  await page.getByRole('button', { name: 'Log out', exact: true }).click()
  await expect(page.getByText('You are logged out')).toBeVisible()
  await page.goto('/my-rentals')
  await expect(page).toHaveURL(/\/login\?next=/)
  expect((await page.request.get(rental)).status()).toBe(401)
  await page.context().addCookies(oldCookies)
  expect((await page.request.get('/api/auth/me')).status()).toBe(401)
})

test('3. administrator manages the catalog', async ({ page, browser }) => {
  const suffix = Date.now().toString().slice(-6)
  await login(page, adminAccount())
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText('Total lockers')).toBeVisible()

  // Create and edit a location
  await page.goto('/admin/locations')
  await page.getByRole('button', { name: 'Add location' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill(`Test Mall ${suffix}`)
  await dialog.getByLabel('City').fill('Karaganda')
  await dialog.getByLabel('Address').fill('Old street 1')
  await dialog.getByRole('button', { name: 'Create location' }).click()
  await expect(page.getByText(`Test Mall ${suffix} created`)).toBeVisible()
  await page.goto(`/admin/locations?search=${suffix}`)
  const row = page.getByRole('row', { name: `Test Mall ${suffix}` })
  await row.getByRole('button', { name: 'Edit' }).click()
  await dialog.getByLabel('Address').fill('New street 2')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(row.getByText('New street 2')).toBeVisible()

  // Create and edit a locker at this location
  await row.getByRole('link', { name: '0 of 0 available' }).click()
  await page.getByRole('button', { name: 'Add locker' }).click()
  await dialog.getByLabel('Number').fill('X-1')
  await dialog.getByLabel('Price per hour').fill('100')
  await dialog.getByRole('button', { name: 'Create locker' }).click()
  const locker = page.getByRole('row', { name: 'X-1' })
  await locker.getByRole('button', { name: 'Edit' }).click()
  await dialog.getByLabel('Price per hour').fill('777')
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(locker.getByText('777 ₸')).toBeVisible()

  // The public catalog shows the change to a guest
  const guest = await (await browser.newContext()).newPage()
  await guest.goto(`/lockers?search=Test Mall ${suffix}`)
  await expect(guest.locator('article')).toContainText('777 ₸')

  // Deactivate: guests see the new state
  await locker.getByRole('button', { name: 'Deactivate' }).click()
  await expect(locker.getByText('Out of service')).toBeVisible()
  await guest.reload()
  await expect(guest.locator('article')).toContainText('Out of service')

  // A location with lockers is protected; afterwards delete the locker and the location
  await page.goto(`/admin/locations?search=${suffix}`)
  await row.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete location' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Location has lockers and cannot be deleted')
  await page.goto(`/admin/lockers?search=${suffix}`)
  await locker.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete locker' }).click()
  await expect(page.getByText('No lockers match these filters')).toBeVisible()
  await page.goto(`/admin/locations?search=${suffix}`)
  await row.getByRole('button', { name: 'Delete' }).click()
  await dialog.getByRole('button', { name: 'Delete location' }).click()
  await expect(page.getByText('No locations match these filters')).toBeVisible()

  // Customers are denied, in the UI and in the API
  await signup(guest, newAccount('Curious Customer'))
  await guest.goto('/admin/lockers')
  await expect(guest.getByRole('heading', { name: 'Access denied' })).toBeVisible()
  expect((await callApi(guest.request, 'GET', '/api/admin/stats')).status()).toBe(403)
  expect((await callApi(guest.request, 'DELETE', '/api/lockers/1')).status()).toBe(403)
})

test('4. a customer cannot reach the rental of another customer, an admin can', async ({ browser }) => {
  const first = await (await browser.newContext()).newPage()
  const second = await (await browser.newContext()).newPage()
  const admin = await (await browser.newContext()).newPage()
  const owner = newAccount('First Owner')
  await signup(first, owner)
  await signup(second, newAccount('Second Stranger'))
  const rental = await rentFreeLocker(first, '1 hour')

  await second.goto(first.url())
  await expect(second.getByRole('heading', { name: 'Access denied' })).toBeVisible()
  expect((await callApi(second.request, 'GET', rental)).status()).toBe(403)
  expect((await callApi(second.request, 'PUT', rental, { duration_hours: 9 })).status()).toBe(403)
  expect((await callApi(second.request, 'POST', `${rental}/complete`)).status()).toBe(403)
  expect((await callApi(second.request, 'DELETE', rental)).status()).toBe(403)

  // JavaScript cannot read the session cookie, and responses contain no secrets
  expect(await first.evaluate(() => document.cookie)).not.toContain('lockerhub_session')
  const profile = await (await first.request.get('/api/auth/me')).text()
  expect(profile).not.toMatch(/hash|argon2|token/)

  // The administrator finds the rental by customer email and completes it
  await login(admin, adminAccount())
  await admin.goto(`/admin/rentals?search=${owner.email}&status=ACTIVE`)
  await admin.getByRole('row', { name: owner.email }).getByRole('button', { name: 'Complete' }).click()
  await admin.getByRole('button', { name: 'Complete rental' }).click()
  await expect(admin.getByText('No rentals match these filters')).toBeVisible()
  await first.reload()
  await expect(first.getByText('Completed')).toBeVisible()
})

test('5. two customers rent the same locker at the same moment: only one succeeds', async ({ browser }) => {
  const pages = await Promise.all([1, 2].map(async () => (await browser.newContext()).newPage()))
  for (const page of pages) await signup(page, newAccount('Fast Customer'))
  await pages[0].goto('/lockers?available=true')
  const path = await pages[0].locator('article').first().getByRole('link').getAttribute('href')

  for (const page of pages) {
    await page.goto(path!)
    await expect(page.getByRole('button', { name: 'Rent locker' })).toBeVisible()
  }
  await Promise.all(pages.map((page) => page.getByRole('button', { name: 'Rent locker' }).click()))

  const results = await Promise.all(
    pages.map((page) =>
      Promise.race([
        page.waitForURL(/\/my-rentals\/\d+$/).then(() => 'rented'),
        page.getByText('Locker is already occupied').waitFor().then(() => 'refused'),
      ]),
    ),
  )
  expect(results.sort()).toEqual(['refused', 'rented'])
})
