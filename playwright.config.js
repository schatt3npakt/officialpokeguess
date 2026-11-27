import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173/pokeguess/'

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL,
    browserName: 'chromium',
    colorScheme: 'light',
    timezoneId: 'UTC',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } }
  ],
  webServer: {
    command: 'node tools/serve.mjs --port 4173 --base /pokeguess/',
    url: baseURL
  }
})
