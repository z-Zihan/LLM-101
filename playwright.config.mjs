import { defineConfig } from '@playwright/test'
import { base } from './site/env.mjs'
const port = process.env.PORT || 4173
const baseURL = 'http://127.0.0.1:' + port + base
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.mjs',
  timeout: 60000,
  workers: 3,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      testMatch: ['**/*.spec.mjs', '**/*.cdp.mjs'],
      use: { browserName: 'chromium', launchOptions: { executablePath: process.env.PW_CHROME } }
    },
    { name: 'webkit', use: { browserName: 'webkit' } }
  ],
  webServer: {
    command: 'node site/preview.mjs --port ' + port,
    url: baseURL,
    reuseExistingServer: !process.env.CI
  }
})
