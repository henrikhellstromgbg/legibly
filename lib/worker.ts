import type { Repository } from './repository.ts'
import type { ScanReport } from './scan-types.ts'
import { verifyDomain } from './verification.ts'
import { runSelectedPages } from './batch.ts'
import { scanAccessibility } from './scanner.ts'
import { createReport } from './report.ts'

export async function processNextJob(store: Repository, options: {
  workerId?: string
  run?: typeof runSelectedPages
  verify?: typeof verifyDomain
} = {}): Promise<boolean> {
  const job = await store.claimJob(options.workerId || `worker-${process.pid}`)
  if (!job?.leaseToken) return false
  const lease = job.leaseToken
  let leaseValid = true
  let renewal: Promise<void> = Promise.resolve()
  // Serialize async renewals: delayed database responses must not overlap or
  // overwrite a later failed lease result with an earlier successful renewal.
  const heartbeat = setInterval(() => {
    renewal = renewal.then(async () => {
      if (!leaseValid) return
      try { leaseValid = await store.renewLease(job.id, lease) }
      catch { leaseValid = false }
    })
  }, 20000)
  try {
    if (job.accountId && job.siteId) {
      const site = await store.getSite(job.accountId, job.siteId)
      if (!site || !await (options.verify || verifyDomain)(site.origin, site.verificationToken)) {
        throw new Error('Domain ownership must be verified again before monitoring.')
      }
    }
    const run = options.run || (job.accountId ? runSelectedPages : async (urls, viewports) =>
      createReport([await scanAccessibility(urls[0], { viewport: viewports[0], ...(job.includeLighthouse ? { includeLighthouse: true } : {}) })], urls, viewports))
    const report: ScanReport = await run(job.urls, job.viewports, {
      maxPages: 100,
      scan: async (url, scanOptions) => {
        await renewal
        if (!leaseValid) throw new Error('Worker lease was lost.')
        return scanAccessibility(url, { ...scanOptions, ...(job.includeLighthouse ? { includeLighthouse: true } : {}) })
      },
    })
    clearInterval(heartbeat)
    await renewal
    if (!leaseValid) throw new Error('Worker lease was lost.')
    await store.completeJob(job.id, lease, report)
    console.log(JSON.stringify({
      event: 'scan-complete', units: report.pages.length,
      completed: report.summary.completed, failed: report.summary.failed,
      wallMs: report.pages.reduce((sum, page) => sum + page.durationMs, 0),
      bytes: report.pages.reduce((sum, page) => sum + page.metrics.bytes, 0),
      requests: report.pages.reduce((sum, page) => sum + page.metrics.requests, 0),
      workerMaxRssKiB: process.resourceUsage().maxRSS,
    }))
  } catch (error) {
    clearInterval(heartbeat)
    await renewal
    await store.failJob(job.id, lease, error instanceof Error ? error.message : 'Scan failed.')
  } finally {
    clearInterval(heartbeat)
  }
  return true
}
