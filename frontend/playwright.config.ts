import { defineConfig, devices } from '@playwright/test'

// Mobile checks run against the production build in the real engines:
// WebKit = Safari on iOS, Chromium = Chrome on Android. Smallest and common sizes for each.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // The PWA service worker would send API calls past page.route() mocks (notably in WebKit).
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'iPhone SE (iOS, 320px)', use: { ...devices['iPhone SE'] } },
    { name: 'iPhone 15 (iOS)', use: { ...devices['iPhone 15'] } },
    { name: 'iPhone 15 landscape (iOS)', use: { ...devices['iPhone 15 landscape'] } },
    { name: 'Galaxy S9+ (Android, 320px)', use: { ...devices['Galaxy S9+'] } },
    { name: 'Pixel 7 (Android)', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
