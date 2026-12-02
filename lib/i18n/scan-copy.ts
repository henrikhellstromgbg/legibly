type Locale = 'sv' | 'en'
const scanErrors = {
  sv: { timeout: 'Det tog för lång tid att starta skanningen. Försök igen om en stund.', unavailable: 'Skanningen kunde inte startas. Försök igen om en stund.', allowance: 'Gränsen för kostnadsfria skanningar är nådd. Försök igen senare.', busy: 'Skanningskön är full. Försök igen om en stund.', expired: 'Rapporten finns inte eller har gått ut.', failed: 'Skanningen kunde inte slutföras. Försök igen om en stund.' },
  en: { timeout: 'Starting the scan took too long. Please try again shortly.', unavailable: 'The scan could not start. Please try again shortly.', allowance: 'The free scan limit has been reached. Please try again later.', busy: 'The scan queue is full. Please try again shortly.', expired: 'The report was not found or has expired.', failed: 'The scan could not complete. Please try again shortly.' },
}
export function scanRequestMessage(issue: unknown, locale: Locale): string {
  if (issue instanceof Error && (issue.name === 'TimeoutError' || /^(?:signal timed out|the operation was aborted due to timeout)$/i.test(issue.message))) return scanErrors[locale].timeout
  if (issue instanceof Error) {
    if (/allowance reached|free scan budget exhausted|usage budget reached/i.test(issue.message)) return scanErrors[locale].allowance
    if (/queue is full|too many/i.test(issue.message)) return scanErrors[locale].busy
    if (/scan not found|report.*expired/i.test(issue.message)) return scanErrors[locale].expired
    if (/isolated scanner could not complete/i.test(issue.message)) return scanErrors[locale].failed
  }
  return issue instanceof Error && issue.message ? issue.message : scanErrors[locale].unavailable
}
