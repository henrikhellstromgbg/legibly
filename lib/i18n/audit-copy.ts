import type { CheckStatus, DocumentationLocale } from '@/lib/documentation'

export const statusText: Record<CheckStatus, Record<DocumentationLocale, string>> = {
  'not-tested': { sv: 'Inte testat', en: 'Not tested' }, pass: { sv: 'OK', en: 'OK' }, fail: { sv: 'Problem', en: 'Problem' }, review: { sv: 'Osäker', en: 'Unsure' },
}

export const words = {
  sv: {
    url: 'Sidans webbadress', viewport: 'Skärmstorlek', desktop: 'Dator', mobile: 'Mobil', scan: 'Granska', running: 'Granskar sidan…', queued: 'Väntar på att börja…',
    error: 'Sidan kunde inte granskas.', initial: 'Sidans första vy', scope: 'Det här kontrollerades', clear: 'Töm', results: 'Resultat',
    load: 'Klicka på Granska för att hämta sidan. Rapportlänken gäller i 24 timmar.',
    download: 'Ladda ned JSON', unknown: 'Ej angivet', source: 'Namnet hämtas från', browser: 'Webbläsaren', estimate: 'Sidans text och etiketter', unexposed: 'Inget namn',
    code: 'Underlag', warnings: 'Att granska', failures: 'Fynd från skanningen', noFailures: 'Inga sådana regelfel hittades.',
    none: 'Inga poster hittades.', date: 'Kontrollerad', final: 'Adress efter omdirigering', headings: 'Rubriker', images: 'Bilder', links: 'Länkar', forms: 'Formulär', metadata: 'Metadata', text: 'Sidans text',
    analyse: 'Analysera texten', textLimit: 'Max 50 000 tecken.', language: 'Textens språk', chooseLanguage: 'Välj språk', notAvailable: 'Sidans innehåll kunde inte läsas. Kör kontrollen igen.',
    missingAlt: 'Alt-text saknas.', emptyAlt: 'Tom alt-text. Kan vara rätt för en dekorativ bild.', providedAlt: 'Alt-text finns. Beskriver den bildens syfte?',
    required: 'Obligatoriskt', optional: 'Inte märkt obligatoriskt', labels: 'Synliga etiketter', name: 'Namn', checkLinks: 'Kontrollera valda länkar', selected: 'Välj länkar',
    maxLinks: 'Välj högst 20 länkar.', reachable: 'Svarade', failure: 'Fel i svaret', restricted: 'Åtkomst nekad', unavailable: 'Kunde inte avgöras', skipped: 'Inte testad',
    stale: 'Sidan kan ha ändrats sedan dess.', method: 'Så kontrollerar vi', fullScan: 'Kör hela tillgänglighetsskanningen', retry: 'Kör igen',
  },
  en: {
    url: 'Page URL', viewport: 'Screen size', desktop: 'Desktop', mobile: 'Mobile', scan: 'Check page', running: 'Checking page…', queued: 'Waiting to start…',
    error: 'The page could not be checked.', initial: 'First page view', scope: 'What we checked', clear: 'Clear', results: 'Results',
    load: 'Click Check page to fetch it. The report link lasts 24 hours.',
    download: 'Download JSON', unknown: 'Not set', source: 'Name taken from', browser: 'The browser', estimate: 'Page text and labels', unexposed: 'No name',
    code: 'Evidence', warnings: 'Review prompts', failures: 'Scan findings', noFailures: 'No matching rule failures found.',
    none: 'No items found.', date: 'Checked', final: 'URL after redirects', headings: 'Headings', images: 'Images', links: 'Links', forms: 'Forms', metadata: 'Metadata', text: 'Page text',
    analyse: 'Analyse text', textLimit: 'Use up to 50,000 characters.', language: 'Text language', chooseLanguage: 'Choose language', notAvailable: 'The page content could not be read. Run the check again.',
    missingAlt: 'Alt text is missing.', emptyAlt: 'Empty alt text. This may suit a decorative image.', providedAlt: 'Alt text is present. Does it explain the image’s purpose?',
    required: 'Required', optional: 'Not marked required', labels: 'Visible labels', name: 'Name', checkLinks: 'Check selected links', selected: 'Choose links',
    maxLinks: 'Choose up to 20 links.', reachable: 'Responded', failure: 'Error response', restricted: 'Access denied', unavailable: 'Could not be determined', skipped: 'Not tested',
    stale: 'The page may have changed since then.', method: 'How we check', fullScan: 'Run the full accessibility scan', retry: 'Try again',
  },
} as const

export const auditCopy = {
  tested: (lang: DocumentationLocale, tested: number, total: number) => lang === 'sv' ? `${tested} av ${total} testade` : `${tested} of ${total} tested`,
  headingJump: (lang: DocumentationLocale, from: string, to: string) => lang === 'sv' ? `Rubriknivån hoppar från ${from} till ${to}. Är ordningen tydlig?` : `Heading level jumps from ${from} to ${to}. Is the order clear?`,
}


export const toolNotes = {
  spacing: { sv: 'Förhandsvisningen testar bara texten i rutan, inte en webbsidas layout.', en: 'The preview tests only the text in this box, not a web page’s layout.' },
  checklist: { sv: 'Egna tester, inte en fullständig bedömning av webbplatsens tillgänglighet.', en: 'Your own checks, not a complete evaluation of the website’s accessibility.' },
  statement: { sv: 'Utkastet bygger på dina uppgifter och är inte granskat. Kontrollera vilka regler som gäller och uppgifterna innan publicering.', en: 'The draft uses your information and has not been reviewed. Check the applicable rules and every claim before publishing.' },
  capture: { sv: 'Gäller sidans testade vy. Inga menyer öppnades eller formulär skickades. Rapportlänken gäller i 24 timmar.', en: 'Covers the tested page view. No menus were opened or forms submitted. The report link lasts 24 hours.' },
  noCertification: { sv: 'Resultatet är inte en fullständig tillgänglighetsbedömning.', en: 'This is not a complete accessibility evaluation.' },
} as const
