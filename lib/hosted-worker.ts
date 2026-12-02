import { createHash, timingSafeEqual } from 'node:crypto'
import type { Repository } from './repository.ts'
import type { PageScan, ScanOptions } from './scan-types.ts'
import { createReport } from './report.ts'
import { verifyDomain } from './verification.ts'

export function hostedWorkerEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return !!env.VERCEL && env.LEGIBLY_SANDBOX_ENABLED === 'true'
}

/** Internal callers authenticate independently of browser cookies and Origin. */
export function authorizedWorkerRequest(request: Request, env: Record<string, string | undefined> = process.env): boolean {
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) return false
  const supplied = authorization.slice(7)
  if (!supplied || supplied.length > 1024) return false
  return [env.WORKER_SECRET, env.CRON_SECRET].some(secret => !!secret && timingSafeEqual(
    createHash('sha256').update(secret).digest(), createHash('sha256').update(supplied).digest(),
  ))
}

type HostedScan = (url: string, options: ScanOptions, context: { jobId: string }) => Promise<PageScan>

/** One page/viewport per invocation. Durable checkpoints, never a request-long crawl. */
export async function processHostedJob(store: Repository, options: {
  preferredJobId?: string
  workerId?: string
  scan?: HostedScan
  verify?: typeof verifyDomain
} = {}): Promise<boolean> {
  if (!store.saveJobPage) throw new Error('Hosted scans require persistent page checkpoints.')
  const job = await store.claimJob(options.workerId || `vercel-${process.pid}`, Date.now(), 180000, options.preferredJobId)
  if (!job?.leaseToken) return false
  const lease = job.leaseToken
  let leaseValid = true
  let renewal: Promise<void> = Promise.resolve()
  const heartbeat = setInterval(() => {
    renewal = renewal.then(async () => {
      if (!leaseValid) return
      try { leaseValid = await store.renewLease(job.id, lease, Date.now(), 180000) }
      catch { leaseValid = false }
    })
  }, 20000)
  const fence = async () => {
    await renewal
    if (!leaseValid) throw new Error('Worker lease was lost.')
  }
  try {
    let origin: string | undefined
    if (job.accountId) {
      const site = job.siteId ? await store.getSite(job.accountId, job.siteId) : null
      if (!site?.verifiedAt || !await (options.verify || verifyDomain)(site.origin, site.verificationToken)) {
        throw new Error('Domain ownership must be verified again before monitoring.')
      }
      origin = site.origin
    }
    let pages = job.completedPages || []
    const missing = job.urls.flatMap(url => job.viewports.map(viewport => ({ url, viewport })))
      .find(unit => !pages.some(page => page.url === unit.url && page.viewport.name === unit.viewport))
    await fence()
    if (missing) {
      const scan = options.scan || (await import('./sandbox-runner.ts')).scanHostedSandbox
      const page = await scan(missing.url, {
        viewport: missing.viewport, allowedOrigin: origin, includeInspection: !job.accountId,
        ...(job.includeLighthouse ? { includeLighthouse: true } : {}),
      }, { jobId: job.id })
      clearInterval(heartbeat)
      await fence()
      const checkpoint = await store.saveJobPage(job.id, lease, page)
      if (!checkpoint.complete) return true
      pages = checkpoint.pages
    }
    clearInterval(heartbeat)
    await fence()
    await store.completeJob(job.id, lease, createReport(pages, job.urls, job.viewports))
  } catch (error) {
    clearInterval(heartbeat)
    await renewal
    // Public scans have no recurring dispatcher: return a terminal, safe error
    // rather than leaving the browser polling a retry that cannot wake itself.
    await store.failJob(job.id, lease, job.accountId
      ? error instanceof Error ? error.message : 'Hosted scan failed.'
      : 'The isolated scanner could not complete this check. Please try again later.', Date.now(), !!job.accountId)
  } finally {
    clearInterval(heartbeat)
  }
  return true
}
