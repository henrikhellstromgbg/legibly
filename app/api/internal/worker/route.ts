import { getStore } from '@/lib/store'
import { api, body, HttpError, json } from '@/lib/http'
import { authorizedWorkerRequest, hostedWorkerEnabled, processHostedJob } from '@/lib/hosted-worker'

export const runtime = 'nodejs'
export const maxDuration = 180

// Vercel Cron supplies Authorization: Bearer CRON_SECRET. The schedule is
// deliberately absent from vercel.json until production release is authorised.
export async function GET(request: Request) { return api(async () => {
  if (!authorizedWorkerRequest(request)) throw new HttpError(401, 'Worker authentication required.')
  if (!hostedWorkerEnabled()) throw new HttpError(503, 'Hosted scanning is not enabled.')
  const store = getStore()
  await store.pruneExpired()
  const scheduled = process.env.LEGIBLY_MONITORING_SCHEDULE_ENABLED === 'true'
    ? await store.scheduleDueScans() : { queued: 0, skipped: 0 }
  return json({ ...scheduled, worked: await processHostedJob(store) })
}) }

export async function POST(request: Request) { return api(async () => {
  if (!authorizedWorkerRequest(request)) throw new HttpError(401, 'Worker authentication required.')
  if (!hostedWorkerEnabled()) throw new HttpError(503, 'Hosted scanning is not enabled.')
  const input = await body(request)
  if (input.jobId !== undefined && (typeof input.jobId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.jobId))) {
    throw new HttpError(400, 'Invalid job identifier.')
  }
  return json({ worked: await processHostedJob(getStore(), { preferredJobId: input.jobId as string | undefined }) })
}) }
