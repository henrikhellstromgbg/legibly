// Trusted, hard-terminable Lighthouse thread. It attaches only to the parent's guarded target.
import { parentPort, workerData } from 'node:worker_threads'
import puppeteer from 'puppeteer-core'
import { navigation, desktopConfig } from 'lighthouse'
import { normalizeLighthouse, unavailableLighthouse, LIGHTHOUSE_VERSION } from '../lib/lighthouse.ts'
import { VIEWPORTS } from '../lib/scan-types.ts'

const input = workerData
let browser, result
try {
  browser = await puppeteer.connect({ browserWSEndpoint: input.browserWSEndpoint, defaultViewport: null, protocolTimeout: 5000 })
  let page
  for (const target of browser.targets().filter(target => target.type() === 'page').slice(0, 20)) {
    const session = await target.createCDPSession()
    try {
      const { targetInfo } = await session.send('Target.getTargetInfo')
      if (targetInfo.targetId === input.targetId) { page = await target.page(); break }
    } finally { await session.detach() }
  }
  if (!page) throw new Error('Guarded target is unavailable.')
  const viewport = VIEWPORTS[input.viewport]
  const output = await navigation(page, input.url, {
    config: input.viewport === 'desktop' ? desktopConfig : { extends: 'lighthouse:default' },
    flags: {
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      // Omit active interactions and transport audits the authenticated gateway cannot measure faithfully.
      skipAudits: ['bf-cache', 'paste-preventing-inputs', 'robots-txt', 'is-crawlable', 'cache-insight', 'modern-http-insight', 'document-latency-insight'], disableFullPageScreenshot: true,
      formFactor: input.viewport,
      screenEmulation: { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: input.viewport === 'mobile', disabled: false },
      throttlingMethod: 'provided', disableStorageReset: true, emulatedUserAgent: false,
      enableErrorReporting: false, logLevel: 'silent', output: 'json',
      maxWaitForFcp: 12000, maxWaitForLoad: 15000,
      pauseAfterFcpMs: 500, pauseAfterLoadMs: 500, networkQuietThresholdMs: 500, cpuQuietThresholdMs: 500,
    },
  })
  result = normalizeLighthouse(output?.lhr, input.url, input.viewport)
  result.warnings = ['Back/forward-cache navigation was not tested in this read-only scan.', 'Full-page screenshot gathering was disabled to preserve the selected viewport and state.', 'Synthetic paste/input interaction checks were not tested in this read-only scan.', 'Robots.txt and crawler permission were not tested because their native Lighthouse fetch cannot use the isolated gateway.', 'Origin cache headers, HTTP protocol and server-response latency recommendations were not tested through the gateway.', ...result.warnings].slice(0, 20)
} catch {
  result = unavailableLighthouse(input.url, input.viewport, 'Lighthouse could not complete its bounded page test.', LIGHTHOUSE_VERSION)
} finally { await browser?.disconnect().catch(() => {}) }
parentPort.postMessage(result)
