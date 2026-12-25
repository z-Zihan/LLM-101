import { defineConfig } from '@playwright/test'
import mobile from './playwright.config.mjs'

// Real desktop input semantics (including Firefox, which has no isMobile mode).
export default defineConfig({
  ...mobile,
  testMatch: '**/*.desktop.mjs',
  use: {
    ...mobile.use,
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false
  },
  projects: ['chromium', 'firefox', 'webkit'].map((browserName) => ({
    name: browserName,
    use: { browserName }
  }))
})
