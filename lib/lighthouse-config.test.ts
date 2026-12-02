import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { desktopConfig } from 'lighthouse'
import { initializeConfig } from 'lighthouse/core/config/config.js'

const gatewayAudits = ['robots-txt', 'is-crawlable', 'cache-insight', 'modern-http-insight', 'document-latency-insight']
test('actual worker audit exclusions remove gateway-distorted checks before SDK category scoring', async () => {
  // The executable worker cannot be imported without attaching to a browser. Read only
  // its literal audit list, then verify the effective configuration with the pinned SDK.
  const source = readFileSync(new URL('../scripts/lighthouse-worker.mjs', import.meta.url), 'utf8')
  const list = source.match(/skipAudits:\s*(\[[^\]]+\])/)?.[1]
  assert.ok(list, 'worker must explicitly configure audit omissions')
  const skipAudits = [...list.matchAll(/'([a-z-]+)'/g)].map(match => match[1])
  for (const id of gatewayAudits) assert.ok(skipAudits.includes(id), `${id} must be excluded before scoring`)
  const { resolvedConfig } = await initializeConfig('navigation', desktopConfig, {
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
    skipAudits, disableFullPageScreenshot: true,
  })
  assert.ok(resolvedConfig.categories && resolvedConfig.audits && resolvedConfig.artifacts)
  assert.deepEqual(Object.keys(resolvedConfig.categories).sort(), ['accessibility', 'best-practices', 'performance', 'seo'])
  const active = resolvedConfig.audits.map(audit => audit.implementation.meta.id)
  for (const id of gatewayAudits) assert.ok(!active.includes(id), `${id} must not contribute false failures or score penalties`)
  assert.ok(!resolvedConfig.artifacts.some(artifact => artifact.id === 'RobotsTxt'), 'native resource fetching must not be used for robots.txt')
  assert.ok(active.includes('document-title') && active.includes('meta-description'), 'supported SEO checks remain active')
})
