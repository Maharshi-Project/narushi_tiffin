import { defineConfig, devices } from '@playwright/test'

/**
 * Critical journeys against the REAL backend (MVP_ROADMAP Milestone 5), not mocks: Spring Boot starts with a
 * throwaway PostgreSQL from Testcontainers (TestBackendApplication) and the local profile's first admin.
 * Needs Docker and Java 21. Ports are unusual on purpose, and existing servers are never reused, so a journey never
 * touches a developer's own database.
 *
 *   npm run test:journey
 */
const API_PORT = 18080
const WEB_PORT = 4180

export default defineConfig({
  testDir: './journey',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [{ name: 'Pixel 7 (Android)', use: { ...devices['Pixel 7'] } }],
  webServer: [
    {
      command: `cd ../backend && ./mvnw -q -B spring-boot:test-run -Dspring-boot.run.profiles=local -Dspring-boot.run.arguments=--server.port=${API_PORT}`,
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 300_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npm run build && npm run preview -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
