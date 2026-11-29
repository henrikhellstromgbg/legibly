import { scanAccessibility, ScanInputError } from '@/lib/scanner'
import { createReport } from '@/lib/report'
export const runtime = 'nodejs'
export const maxDuration = 60
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (typeof body?.url !== 'string' || body.url.length > 2048) return Response.json({ error: 'Enter a website URL.' }, { status: 400 })
    if (body.viewport !== undefined && !['desktop', 'mobile'].includes(body.viewport)) return Response.json({ error: 'Choose desktop or mobile.' }, { status: 400 })
    const page = await scanAccessibility(body.url, { viewport: body.viewport || 'desktop' })
    return Response.json(createReport([page]), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof ScanInputError) return Response.json({ error: error.message }, { status: 400 })
    console.error('Scan failed:', error instanceof Error ? error.message : 'Unknown error')
    return Response.json({ error: 'The scan could not be completed. Please try again.' }, { status: 503 })
  }
}
