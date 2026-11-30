import { handleGatewayRequest } from '@/lib/sandbox-gateway'
import { getStore } from '@/lib/store'
export const runtime = 'nodejs'
export const maxDuration = 15
export async function POST(request: Request) {
  const secret = process.env.LEGIBLY_SANDBOX_GATEWAY_SECRET
  if (!secret) return Response.json({ error: 'Scanner gateway unavailable.' }, { status: 503, headers: { 'cache-control': 'private, no-store' } })
  return handleGatewayRequest(request, { secret, consumeBudget: (...args) => getStore().consumeBudget(...args), releaseBudget: (...args) => getStore().releaseBudget(...args) })
}
