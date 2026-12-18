import { expect, test } from '@playwright/test'
import { adminAccount, login, newAccount, rentFreeLocker, signup } from './helpers'

// Real screenshots of the running application for README.md: SCREENSHOTS=1 ./scripts/run-integration-tests.sh
test.skip(!process.env.SCREENSHOTS, 'only on request')
test.use({ viewport: { width: 1280, height: 860 }, timezoneId: 'Asia/Almaty' })

const DIR = process.env.SCREENSHOTS_DIR ?? '../docs/screenshots'

test('take screenshots', async ({ page, browser }) => {
  const shot = async (name: string, fullPage = false) => {
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: `${DIR}/${name}.png`, fullPage })
  }

  await page.goto('/')
  await expect(page.locator('article').first()).toBeVisible()
  await shot('home', true)
  await page.goto('/locations')
  await shot('locations')
  await page.goto('/login')
  await shot('login')

  await signup(page, newAccount('Aliya Sample'))
  for (const hours of ['3 hours', '1 day']) await rentFreeLocker(page, hours)
  await page.getByRole('button', { name: 'Complete' }).click()
  await page.getByRole('button', { name: 'Complete rental' }).click()
  await expect(page.getByText('Completed', { exact: true })).toBeVisible()
  await rentFreeLocker(page, '6 hours')
  await expect(page.getByRole('status').getByText(/is yours/)).toHaveCount(0, { timeout: 10_000 })
  await shot('rental-details')
  await page.goto('/my-rentals')
  await shot('my-rentals')
  await page.goto('/lockers?city=Almaty&sort_by=hourly_rate&order=asc')
  await shot('lockers')
  await page.goto('/lockers/8?hours=24')
  await shot('locker-details')
  await page.goto('/profile')
  await shot('profile', true)

  await page.context().clearCookies()
  await login(page, adminAccount())
  await page.goto('/admin')
  await shot('admin-dashboard', true)
  await page.goto('/admin/lockers')
  await shot('admin-lockers')
  await page.goto('/admin/locations')
  await page.getByRole('button', { name: 'Edit' }).first().click()
  await shot('admin-locations')
  await page.goto('/admin/rentals')
  await shot('admin-rentals')

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobile = await phone.newPage()
  for (const [path, name] of [['/', 'mobile-home'], ['/lockers', 'mobile-lockers']]) {
    await mobile.goto(path)
    await mobile.waitForLoadState('networkidle')
    await mobile.screenshot({ path: `${DIR}/${name}.png` })
    // Nothing may stick out sideways on a phone
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  }
})
