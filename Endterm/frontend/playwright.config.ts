import { defineConfig, devices } from '@playwright/test'

// Started by ../scripts/run-integration-tests.sh, which prepares a disposable copy of the whole application
export default defineConfig({
  testDir: './e2e',
  workers: 1, // the scenarios share one database
  forbidOnly: true,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
  },
})
