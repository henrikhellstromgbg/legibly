import type { CheckStatus, DocumentationLocale } from '@/lib/documentation'

export const statusText: Record<CheckStatus, Record<DocumentationLocale, string>> = {
  'not-tested': { sv: 'Inte testat', en: 'Not tested' }, pass: { sv: 'OK', en: 'OK' }, fail: { sv: 'Problem', en: 'Problem' }, review: { sv: 'Osäker', en: 'Unsure' },
}

export const checklistSummary: Record<string, Record<DocumentationLocale, string>> = {
  keyboard: { sv: 'Prova sidan utan mus. Når du allt?', en: 'Use the page without a mouse. Can you reach everything?' },
  focus: { sv: 'Tabba genom sidan. Syns det var du är?', en: 'Tab through the page. Can you see where you are?' },
  structure: { sv: 'Lyssna på rubrikerna med en skärmläsare. Beskriver de sidan?', en: 'Hear the headings with a screen reader. Do they describe the page?' },
  names: { sv: 'Läs länkar, knappar och bildtexter. Framgår syftet?', en: 'Read links, buttons and image text. Is their purpose clear?' },
  forms: { sv: 'Prova formulär i en säker testmiljö. Förstår du vad du ska fylla i?', en: 'Try forms in a safe test setup. Is it clear what to enter?' },
  zoom: { sv: 'Förstora sidan och gör fönstret smalt. Går allt att nå?', en: 'Zoom in and narrow the window. Can you still reach everything?' },
  spacing: { sv: 'Öka textens avstånd. Syns all text och alla knappar?', en: 'Increase text spacing. Are all words and buttons still shown?' },
  contrast: { sv: 'Prova färgparen. Förstår du också sidan utan färg?', en: 'Check colour pairs. Does the page also make sense without colour?' },
  media: { sv: 'Prova filmer och ljud. Finns text och går rörelse att pausa?', en: 'Try video and sound. Is there text, and can you pause motion?' },
  content: { sv: 'Be en läsare prova en viktig uppgift. Är nästa steg tydligt?', en: 'Ask a reader to try a key task. Is the next step clear?' },
}

export const words = {
  sv: {
    url: 'Sidans webbadress', viewport: 'Skärmstorlek', desktop: 'Dator', mobile: 'Mobil', scan: 'Granska', running: 'Granskar sidan…', queued: 'Väntar på att börja…',
    error: 'Sidan kunde inte granskas.', initial: 'Sidans första vy', scope: 'Det här kontrollerades', clear: 'Töm', results: 'Resultat',
    load: 'Vi hämtar sidan när du klickar på Granska. Ingen e-post behövs. Rapportlänken gäller i 24 timmar.',
    download: 'Ladda ned JSON', unknown: 'Ej angivet', source: 'Namnet hämtas från', browser: 'Webbläsaren', estimate: 'Sidans text och etiketter', unexposed: 'Inget namn',
    code: 'Visa underlag', warnings: 'Att granska', failures: 'Fynd från skanningen', noFailures: 'Inga sådana regelfel hittades.',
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
    load: 'We fetch the page when you click Check page. No email needed. The report link lasts 24 hours.',
    download: 'Download JSON', unknown: 'Not set', source: 'Name taken from', browser: 'The browser', estimate: 'Page text and labels', unexposed: 'No name',
    code: 'Show evidence', warnings: 'Review prompts', failures: 'Scan findings', noFailures: 'No matching rule failures found.',
    none: 'No items found.', date: 'Checked', final: 'URL after redirects', headings: 'Headings', images: 'Images', links: 'Links', forms: 'Forms', metadata: 'Metadata', text: 'Page text',
    analyse: 'Analyse text', textLimit: 'Use up to 50,000 characters.', language: 'Text language', chooseLanguage: 'Choose language', notAvailable: 'The page content could not be read. Run the check again.',
    missingAlt: 'Alt text is missing.', emptyAlt: 'Empty alt text. This may suit a decorative image.', providedAlt: 'Alt text is present. Does it explain the image’s purpose?',
    required: 'Required', optional: 'Not marked required', labels: 'Visible labels', name: 'Name', checkLinks: 'Check selected links', selected: 'Choose links',
    maxLinks: 'Choose up to 20 links.', reachable: 'Responded', failure: 'Error response', restricted: 'Access denied', unavailable: 'Could not be determined', skipped: 'Not tested',
    stale: 'The page may have changed since then.', method: 'How we check', fullScan: 'Run the full accessibility scan', retry: 'Try again',
  },
} as const

export const auditCopy = {
  method: { sv: { spacing: 'Så testar du', calculation: 'Så räknar vi' }, en: { spacing: 'How to test', calculation: 'How this works' } },
  spacingDetail: (lang: DocumentationLocale, width: number) => lang === 'sv' ? `Teknisk detalj: statusen mäter sidledes överflöde i just denna ruta. Faktisk bredd: ${width} CSS px. Högst 20 000 tecken. Ingen kod körs.` : `Technical detail: the status measures horizontal overflow in this box only. Actual width: ${width} CSS px. Up to 20,000 characters. No code is run.`,
  tested: (lang: DocumentationLocale, tested: number, total: number) => lang === 'sv' ? `${tested} av ${total} testade` : `${tested} of ${total} tested`,
  headingJump: (lang: DocumentationLocale, from: string, to: string) => lang === 'sv' ? `Rubriknivån hoppar från ${from} till ${to}. Är ordningen tydlig?` : `Heading level jumps from ${from} to ${to}. Is the order clear?`,
}
