type Locale = 'sv' | 'en'
const scanErrors = {
  sv: { timeout: 'Det tog för lång tid att starta skanningen. Försök igen om en stund.', unavailable: 'Skanningen kunde inte startas. Försök igen om en stund.' },
  en: { timeout: 'Starting the scan took too long. Please try again shortly.', unavailable: 'The scan could not start. Please try again shortly.' },
}
export function scanRequestMessage(issue: unknown, locale: Locale): string {
  if (issue instanceof Error && (issue.name === 'TimeoutError' || /^(?:signal timed out|the operation was aborted due to timeout)$/i.test(issue.message))) return scanErrors[locale].timeout
  return issue instanceof Error && issue.message ? issue.message : scanErrors[locale].unavailable
}
