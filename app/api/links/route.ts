import { api, body, HttpError, json } from '@/lib/http'
import { assertSameOrigin } from '@/lib/auth'
import { getStore } from '@/lib/store'
import { checkLinks, selectCapturedLinks, LINK_CHECK_LIMIT } from '@/lib/link-checker'

export const runtime = 'nodejs'
export const maxDuration = 30
export async function POST(request: Request) {
  return api(async () => {
    try { assertSameOrigin(request) } catch { throw new HttpError(403, 'A same-origin request is required.') }
    if (process.env.VERCEL) throw new HttpError(503, 'Website checks require the isolated persistent scanning backend. Local tools remain available.')
    const store = getStore()
    const client = process.env.LEGIBLY_TRUST_PROXY === 'true' ? request.headers.get('x-real-ip') || 'shared' : 'shared'
    await store.consumeBudget('link-request:deployment', 30, 3600000)
    await store.consumeBudget(`link-request:${client}`, 3, 3600000)
    const input = await body(request)
    if (typeof input.jobId !== 'string' || input.jobId.length > 64 || typeof input.token !== 'string' || input.token.length > 128) throw new HttpError(404, 'Scan not found.')
    if (!Array.isArray(input.urls) || !input.urls.length || input.urls.length > LINK_CHECK_LIMIT || input.urls.some(url => typeof url !== 'string' || url.length > 2048)) throw new HttpError(400, `Choose between 1 and ${LINK_CHECK_LIMIT} captured links.`)
    const job = await store.getPublicJob(input.jobId, input.token)
    if (!job) throw new HttpError(404, 'Scan not found or expired.')
    if (job.status !== 'completed' || !job.report) throw new HttpError(409, 'Wait for a completed scan before checking its links.')
    let selected: string[]
    try { selected = selectCapturedLinks(job.report, input.urls as string[]) } catch { throw new HttpError(403, 'Only captured read-only HTTP(S) page links can be checked.') }
    for (let unit = 0; unit < selected.length; unit++) await store.consumeBudget('link-unit:deployment', 200, 86400000)
    return json(await checkLinks(selected))
  })
}
