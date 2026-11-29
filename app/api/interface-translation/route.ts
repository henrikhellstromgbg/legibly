import { assertSameOrigin } from '@/lib/auth'
import { body, HttpError, json } from '@/lib/http'
import { getStore } from '@/lib/store'
import { RequestBodyError } from '@/lib/request-body'
import { InterfaceTranslationError, interfaceTranslationConfig, localInterfaceMessages, reserveInterfaceTranslationUsage, translatePublicInterface } from '@/lib/interface-translation'

export const runtime = 'nodejs'
export const maxDuration = 20

// Source-catalogue inspection only. Requested language is never presented as an
// available page translation: the response explicitly names the effective source.
export async function GET(request: Request) {
  try { return json(localInterfaceMessages(new URL(request.url).searchParams.get('locale') || 'en')) }
  catch (error) { return json({ error: error instanceof InterfaceTranslationError ? error.message : 'Invalid interface language.' }, 400) }
}

export async function POST(request: Request) {
  try {
    try { assertSameOrigin(request) } catch { throw new HttpError(403, 'A same-origin request is required.') }
    // No paid provider request is possible without dedicated credentials, an
    // explicit enable flag, verified attribution and a configured usage budget.
    const config = interfaceTranslationConfig()
    const input = await body(request)
    return json(await translatePublicInterface(input, config, {
      reserve: usage => reserveInterfaceTranslationUsage(getStore(), config, usage),
      signal: request.signal,
    }))
  } catch (error) {
    const known = error instanceof InterfaceTranslationError || error instanceof HttpError || error instanceof RequestBodyError
    return json({ error: known ? error.message : 'Interface translation is unavailable. The original interface remains available.' }, known ? error.status : 503)
  }
}
