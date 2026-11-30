import { defineConfig } from '@playwright/test'
const baseURL = process.env.LEGIBLY_LAYOUT_ORIGIN || 'http://127.0.0.1:3094'
const origin = new URL(baseURL)
if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname) || origin.origin !== baseURL) throw new Error('Use a local built review server.')
export default defineConfig({
  testDir: './tests/browser', fullyParallel: false, workers: 2,
  timeout: 30000, expect: { timeout: 7000 }, forbidOnly: !!process.env.CI,
  outputDir: '.omx/artifacts/playwright',
  reporter: [['list'], ['html', { outputFolder: '.omx/artifacts/playwright-html', open: 'never' }]],
  use: { baseURL, browserName: 'chromium', channel: 'chrome', headless: true, trace: 'retain-on-failure' },
  webServer: process.env.LEGIBLY_LAYOUT_ORIGIN ? undefined : {
    command: 'npm run start -- --hostname 127.0.0.1 --port 3094', url: baseURL,
    reuseExistingServer: false, timeout: 30000,
    env: { LEGIBLY_URL_TOOLS_ENABLED: 'true', LEGIBLY_PUBLIC_DOMAINS_READY: 'se,eu', LEGIBLY_INDEXABLE: 'false', LEGIBLY_PREVIEW_CONSENT_UI: 'true' },
  },
})
