import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  globalSetup: './tests/build.ts',
  outputDir: 'node_modules/.tmp/test-results',
  fullyParallel: true,
  workers: 4,
  timeout: 40_000,
  reporter: 'list',
  use: { locale: 'en-GB' },
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    // The engine behind every iPhone browser and installed iOS app
    { name: 'webkit', use: { ...devices['iPhone 14'] } }
  ]
})
