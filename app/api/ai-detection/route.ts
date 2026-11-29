import { api, body, HttpError, json, user } from '@/lib/http'
import { getStore } from '@/lib/store'
import { detectAiText, detectorConfig, DetectorError, reserveDetectorUsage, validateDetectorInput } from '@/lib/ai-detector'

export const runtime = 'nodejs'
export const maxDuration = 20

export async function POST(request: Request) {
  return api(async () => {
    try {
      // Gate before opening storage: missing optional credentials must not affect independent tools.
      const config = detectorConfig()
      const account = await user(request)
      if (!account.emailVerified) throw new HttpError(403, 'Verify your account email before using an externally metered detector.')
      const value = await body(request)
      const { input } = validateDetectorInput(value)
      const store = getStore()
      const result = await detectAiText(input, config, { reserve: () => reserveDetectorUsage(store, account.id, config), signal: request.signal })
      return json(result)
    } catch (error) {
      if (error instanceof DetectorError) return json({ error: error.message }, error.status)
      throw error
    }
  })
}
