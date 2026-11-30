import type { Impact } from '@/lib/scan-types'
type Language = 'sv' | 'en'

export const reportWords = {
  sv: {
    title: 'Tillgänglighetsrapport', rescan: 'Skanna igen', scanning: 'Startar ny skanning…', download: 'Ladda ned JSON',
    scanned: 'Skannad', desktop: 'Dator', mobile: 'Mobil', all: 'Alla fynd', areas: 'Filtrera fynd efter område',
    findings: 'Automatiskt upptäckta överträdelser', grouped: 'Antalen gäller grupperade regelfynd. Alla berörda element finns i underlaget.',
    severity: 'Allvarlighetsgrad från testmotorn', affected: 'berörda element', visible: 'regelfynd visas', noArea: 'Inga automatiskt upptäckta överträdelser i det här området.',
    noFindings: 'Inga automatiska överträdelser hittades i de genomförda testerna.', noneCompleted: 'Inget sidtest kunde slutföras. Det finns inget underlag för att bedöma tillgängligheten.',
    limitations: 'Resultatet gäller bara testade sidor, skärmstorlekar och tillstånd. Det intygar inte full tillgänglighet eller juridisk efterlevnad.',
    guide: 'Så åtgärdar du det', tool: 'Öppna relevant verktyg', contrast: 'Öppna kontrastverktyget', guidance: 'Förslag till åtgärd',
    show: 'Visa fångat element', showNote: 'Detta är underlaget från skanningen, inte en livevy av webbplatsen. Inga kontroller öppnas eller klickas.',
    reference: 'Regelreferens', tags: 'Regelgrupper', occurrences: 'Förekomster', selector: 'Selektor', snippet: 'HTML vid skanning', reason: 'Kontrollens underlag',
    details: 'Testad omfattning och kontroller', selected: 'Valda sidor', completed: 'Genomförda sidtester', failed: 'Ej genomförda sidtester',
    rules: 'Regler med överträdelser', elements: 'Berörda element', review: 'Behöver granskas', passed: 'Godkända kontroller',
    reviewIntro: 'Motorn kunde inte avgöra dessa kontroller. De är varken godkända eller bekräftade överträdelser.',
    passedIntro: 'Dessa automatiska kontroller godkändes i det testade tillståndet. Andra krav kan fortfarande vara otestade.',
    original: 'Begärd adress', final: 'Slutadress', viewport: 'Skärmstorlek', state: 'Testat tillstånd', engine: 'Testmotor',
    initial: 'Sidans ursprungliga tillstånd, utan interaktion', untested: 'Inte testat', failedPage: 'Sidan kunde inte testas', blocked: 'Blockerad', timeout: 'Tidsgräns överskreds',
    failureNotice: 'Misslyckade och blockerade tester ger inget besked om sidans tillgänglighet.', partial: 'Delvis täckning: vissa resurser kunde inte läsas. Ett försvunnet fynd är inte bevis på att det åtgärdats.',
    countNote: 'Samma element kan förekomma i flera regler eller skärmstorlekar. Det är inte ett antal unika problem på hela webbplatsen.',
    engineLanguage: 'Regelnamn och tekniskt underlag visas på testmotorns språk.', shared: 'Dela bara rapporten med personer som får ta del av sidans underlag.',
    exportTitle: 'Ett underlag att arbeta vidare med', exportNote: 'Alla fångade fynd och element är tillgängliga här. Ladda ned JSON för din utvecklare. Betalda rapportformat är ännu inte tillgängliga.', plans: 'Se planerade rapporter',
    unknown: 'Ej angivet', coverage: 'Resurstäckning', complete: 'Fullständig inom den testade avgränsningen', partialLabel: 'Delvis', date: 'Rapportdatum', pages: 'sidor',
  },
  en: {
    title: 'Accessibility report', rescan: 'Rescan', scanning: 'Starting new scan…', download: 'Download JSON',
    scanned: 'Scanned', desktop: 'Desktop', mobile: 'Mobile', all: 'All issues', areas: 'Filter issues by area',
    findings: 'Automatically detected violations', grouped: 'Counts describe grouped failed rules. Every affected element remains in the evidence.',
    severity: 'Severity reported by the test engine', affected: 'affected elements', visible: 'grouped findings shown', noArea: 'No automatically detected violations in this area.',
    noFindings: 'No automated violations found in the completed tests.', noneCompleted: 'No page test completed. There is no evidence to assess accessibility.',
    limitations: 'Results apply only to the pages, viewports and states tested. They do not certify full accessibility or legal compliance.',
    guide: 'How to fix', tool: 'Open related tool', contrast: 'Open contrast tool', guidance: 'Fix guidance',
    show: 'Show captured element', showNote: 'This is evidence captured during the scan, not a live view of the website. No controls are opened or clicked.',
    reference: 'Rule reference', tags: 'Rule groups', occurrences: 'Occurrences', selector: 'Selector', snippet: 'HTML captured during the scan', reason: 'Check evidence',
    details: 'Tested scope and checks', selected: 'Selected pages', completed: 'Completed page tests', failed: 'Page tests not completed',
    rules: 'Rules with violations', elements: 'Affected elements', review: 'Requires review', passed: 'Passed checks',
    reviewIntro: 'The engine could not determine these checks. They are neither passes nor confirmed violations.',
    passedIntro: 'These automated checks passed in the tested state. Other requirements may remain untested.',
    original: 'Requested URL', final: 'Final URL', viewport: 'Viewport', state: 'Tested state', engine: 'Engine',
    initial: 'Initial page state, without interaction', untested: 'Not tested', failedPage: 'Page could not be tested', blocked: 'Blocked', timeout: 'Timed out',
    failureNotice: 'Failed or blocked tests provide no conclusion about the page’s accessibility.', partial: 'Partial coverage: some resources could not be read. A disappearing finding is not evidence that it was fixed.',
    countNote: 'An element can appear under several rules or viewports. This is not a count of unique issues across the whole website.',
    engineLanguage: 'Rule names and technical evidence use the test engine’s language.', shared: 'Only share this report with people authorised to see the page evidence.',
    exportTitle: 'Evidence to work with', exportNote: 'Every captured finding and element is available here. Download JSON for your developer. Paid report formats are not available yet.', plans: 'View planned reports',
    unknown: 'Not specified', coverage: 'Resource coverage', complete: 'Complete within the tested scope', partialLabel: 'Partial', date: 'Report date', pages: 'pages',
  },
}
export const reportImpactLabels: Record<Impact | 'unknown', Record<Language, string>> = {
  critical: { sv: 'Kritisk', en: 'Critical' }, serious: { sv: 'Allvarlig', en: 'Serious' }, moderate: { sv: 'Måttlig', en: 'Moderate' }, minor: { sv: 'Mindre', en: 'Minor' }, unknown: { sv: 'Ej graderad', en: 'Not rated' },
}

