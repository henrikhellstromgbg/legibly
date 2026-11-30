export type DocumentationLocale = 'sv' | 'en'
export type LocalisedText = Record<DocumentationLocale, string>

export const DOCUMENTATION_SOURCES = {
  spacing: { title: 'W3C: Text Spacing (1.4.12)', url: 'https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html' },
  reflow: { title: 'W3C: Reflow (1.4.10)', url: 'https://www.w3.org/WAI/WCAG22/Understanding/reflow.html' },
  checks: { title: 'WAI: Easy Checks', url: 'https://www.w3.org/WAI/test-evaluate/easy-checks/' },
  publicStatement: { title: 'Digg: Skapa en tillgänglighetsredogörelse', url: 'https://www.digg.se/kunskap-och-stod/digital-tillganglighet/skapa-en-tillganglighetsredogorelse' },
  complaint: { title: 'Digg: Anmäl bristande tillgänglighet', url: 'https://www.digg.se/tdosanmalan' },
  eaaInformation: { title: 'PTS: Information om tjänstens tillgänglighet', url: 'https://www.pts.se/digital-inkludering/lagen-om-vissa-produkters-och-tjansters-tillganglighet/information-om-tjanstens-tillganglighet/' },
  eaaScope: { title: 'SFS 2023:254', url: 'https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2023254-om-vissa-produkters-och-tjansters_sfs-2023-254/' },
} as const

export const SPACING_PRESET = { lineHeight: 1.5, paragraphSpacing: 2, letterSpacing: 0.12, wordSpacing: 0.16 } as const
export const REFLOW_WIDTH = 320
export const DEFAULT_SPACING = { fontSize: 16, width: 640, lineHeight: 1.45, paragraphSpacing: 1, letterSpacing: 0, wordSpacing: 0 }
export type SpacingSettings = { [K in keyof typeof DEFAULT_SPACING]: number }
export const SPACING_RANGES: Record<keyof SpacingSettings, { min: number; max: number; step: number }> = {
  fontSize: { min: 12, max: 40, step: 1 }, width: { min: 240, max: 960, step: 10 },
  lineHeight: { min: 1, max: 3, step: 0.05 }, paragraphSpacing: { min: 0, max: 4, step: 0.1 },
  letterSpacing: { min: 0, max: 0.3, step: 0.01 }, wordSpacing: { min: 0, max: 0.5, step: 0.01 },
}
export function spacingSettings(input: Partial<SpacingSettings> = {}): SpacingSettings {
  const settings = { ...DEFAULT_SPACING, ...input }
  for (const key of Object.keys(SPACING_RANGES) as (keyof SpacingSettings)[]) {
    const { min, max } = SPACING_RANGES[key]
    if (!Number.isFinite(settings[key]) || settings[key] < min || settings[key] > max) throw new Error(`Invalid spacing setting: ${key}.`)
  }
  return settings
}
export function applySpacingPreset(settings: SpacingSettings): SpacingSettings {
  return spacingSettings({ ...settings, ...SPACING_PRESET })
}
export function spacingStyles(settings: SpacingSettings) {
  const checked = spacingSettings(settings)
  return { fontSize: `${checked.fontSize}px`, lineHeight: checked.lineHeight, letterSpacing: `${checked.letterSpacing}em`, wordSpacing: `${checked.wordSpacing}em`, paragraphMargin: `${checked.paragraphSpacing}em`, width: `${checked.width}px` }
}
export function hasPreviewOverflow(clientWidth: number, scrollWidth: number): boolean {
  return Number.isFinite(clientWidth) && Number.isFinite(scrollWidth) && clientWidth > 0 && scrollWidth - clientWidth > 1
}

export type CheckStatus = 'not-tested' | 'pass' | 'fail' | 'review'
export type ChecklistItem = { id: string; category: LocalisedText; title: LocalisedText; procedure: LocalisedText; evidence: LocalisedText }
export const CHECKLIST: ChecklistItem[] = [
  { id: 'keyboard', category: { sv: 'Tangentbord', en: 'Keyboard' }, title: { sv: 'Nå viktiga funktioner utan mus', en: 'Reach important functions without a mouse' }, procedure: { sv: "Använd Tab, Skift+Tab, Enter och vid behov piltangenter. Gör en vanlig uppgift. Kan du nå och lämna varje del? Prova Escape där den ska stänga en meny eller dialog.", en: 'Use Tab, Shift+Tab, Enter and arrow keys where appropriate. Follow a real task. Check that you can leave every component and that Escape works where expected.' }, evidence: { sv: 'Anteckna uppgift, sidadress, komponent och var du fastnade.', en: 'Record the task, page, component and where you became stuck.' } },
  { id: 'focus', category: { sv: 'Tangentbord', en: 'Keyboard' }, title: { sv: 'Följ synligt fokus och rimlig ordning', en: 'Follow visible focus in a sensible order' }, procedure: { sv: "Tabba genom sidan. Se att fokus syns och följer en ordning som går att förstå. Fast innehåll får inte dölja fokus. Prova även öppna menyer och dialoger när det är säkert.", en: 'Tab through the page. Check that focus is visible, is not hidden behind fixed content and follows a sensible order. Try opened menus and dialogs where safe.' }, evidence: { sv: 'Beskriv vilket element som hade fokus och vad som dolde det.', en: 'Describe the focused element and anything obscuring it.' } },
  { id: 'structure', category: { sv: 'Skärmläsare', en: 'Screen reader' }, title: { sv: 'Förstå rubriker och sidans struktur', en: 'Understand headings and page structure' }, procedure: { sv: "Lyssna på rubrikerna med en skärmläsare. Gå mellan sidans huvuddelar. Hjälper rubrikerna och sidans titel dig att förstå vad sidan handlar om?", en: 'With a screen reader, inspect the heading list and navigate main regions. Consider whether headings and the page title explain the content.' }, evidence: { sv: 'Ange skärmläsare, webbläsare och exempel på otydlig struktur.', en: 'Record the screen reader, browser and examples of unclear structure.' } },
  { id: 'names', category: { sv: 'Innehåll och kontroller', en: 'Content and controls' }, title: { sv: 'Förstå länkar, knappar och bildalternativ', en: 'Understand links, buttons and image alternatives' }, procedure: { sv: "Läs namnen på länkar och knappar där de används. Förstår du syftet? Granska bilder med budskap och rena prydnader var för sig. Tom alt-text kan vara rätt för en bild utan eget budskap.", en: 'Check that names describe purpose in context. Assess informative and purely decorative images separately. Empty alt text is not automatically wrong.' }, evidence: { sv: 'Spara namn, sammanhang och den information som saknas.', en: 'Record the name, context and any missing information.' } },
  { id: 'forms', category: { sv: 'Formulär', en: 'Forms' }, title: { sv: 'Förstå etiketter, instruktioner och fel', en: 'Understand labels, instructions and errors' }, procedure: { sv: "Läs fältens namn och stödtext med tangentbord och skärmläsare. Prova fel bara i en godkänd testmiljö. Skicka inga köp, meddelanden eller andra riktiga formulär.", en: 'Read labels and instructions using a keyboard and screen reader. Test validation only in an approved test environment: do not accidentally submit purchases, messages or other real forms.' }, evidence: { sv: 'Ange testmiljö och hur namn, obligatoriska fält och fel kommunicerades.', en: 'Record the test environment and how names, required fields and errors were conveyed.' } },
  { id: 'zoom', category: { sv: 'Förstoring', en: 'Enlargement' }, title: { sv: 'Förstora och kontrollera omflöde', en: 'Enlarge content and check reflow' }, procedure: { sv: "Förstora texten till 200 procent. Testa också en bredd på 320 CSS-pixlar. Det motsvarar 1280 pixlar vid 400 procent zoom. Leta efter innehåll som försvinner och sidledsrullning som inte behövs. Kartor och vissa tabeller kan behöva både höjd och bredd.", en: "Try 200 percent text enlargement. Then test a width of 320 CSS pixels. For example, use 1280 pixels at 400 percent zoom. Check for lost content and needless sideways scrolling. Maps and some tables may need both dimensions." }, evidence: { sv: 'Anteckna zoom, faktisk visningsbredd och vad som saknades.', en: 'Record zoom, actual viewport width and missing content.' } },
  { id: 'spacing', category: { sv: 'Text', en: 'Text' }, title: { sv: 'Ändra textavstånd utan att tappa innehåll', en: 'Change text spacing without losing content' }, procedure: { sv: "Ändra alla fyra textavstånd som beskrivs i WCAG 1.4.12. Använd ett verktyg som kan ändra dem. Kontrollera att text och knappar syns och inte överlappar. Allt innehåll ska gå att nå.", en: 'Use an appropriate user tool to change all four spacing properties in WCAG 1.4.12. Check clipped or overlapping text, hidden functions and access to all content.' }, evidence: { sv: 'Beskriv hur avstånden ändrades och vilken komponent som påverkades.', en: 'Describe how spacing was changed and which component was affected.' } },
  { id: 'contrast', category: { sv: 'Färg', en: 'Colour' }, title: { sv: 'Kontrollera färgkombinationer och tillstånd', en: 'Check colour combinations and states' }, procedure: { sv: "Mät de färger som används ihop för text och bakgrund. Granska också fokus, fel och avstängda reglage där de finns. Viktiga budskap ska gå att förstå även utan färg.", en: 'Measure relevant text and background colours. Also assess focus, error and inactive states in context. Check that important information is not conveyed by colour alone.' }, evidence: { sv: 'Spara färgparet, förhållandet, textstorlek och det granskade tillståndet.', en: 'Record the colour pair, ratio, text size and tested state.' } },
  { id: 'media', category: { sv: 'Media och rörelse', en: 'Media and motion' }, title: { sv: 'Bedöm textning, alternativ och rörelse', en: 'Assess captions, alternatives and motion' }, procedure: { sv: "Prova de filmer och ljud som finns på sidan. Granska att text och andra sätt att ta del av innehållet stämmer. Kan du pausa störande rörelse? Prova även valet för minskad rörelse där det finns.", en: 'Inspect relevant media alternatives, caption content and controls for distracting motion. Test reduced-motion settings where applicable.' }, evidence: { sv: 'Ange mediet och vilket alternativ eller vilken kontroll som saknas.', en: 'Record the media and missing alternative or control.' } },
  { id: 'content', category: { sv: 'Innehåll', en: 'Content' }, title: { sv: 'Bedöm begriplighet och instruktioner', en: 'Assess clarity and instructions' }, procedure: { sv: "Låt en person i målgruppen prova en viktig uppgift. Är orden, ordningen och stegen lätta att förstå? LIX eller Flesch kan ge stöd när du skriver om text. Ett värde visar inte vad läsaren förstår.", en: 'Ask someone in the intended audience to understand an important task. Assess wording, order and instructions. A readability score can support editing but cannot determine understanding.' }, evidence: { sv: 'Beskriv uppgiften, målgruppen och vilka formuleringar som behöver förklaras.', en: 'Record the task, audience and wording needing explanation.' } },
]
export type ChecklistObservation = { id: string; status: CheckStatus; notes: string }
export type ChecklistInput = { scope: string; reviewedOn: string; environment: string; observations: ChecklistObservation[] }
export type ChecklistReport = { version: 1; locale: DocumentationLocale; scope: string; reviewedOn: string | null; environment: string; observations: ChecklistObservation[]; summary: Record<CheckStatus, number>; limitation: string }
const validStatuses = new Set<CheckStatus>(['not-tested', 'pass', 'fail', 'review'])
export const DOCUMENTATION_LIMITS = { field: 4000, notes: 2000, total: 40000, preview: 20000 } as const
const clean = (value: string, limit: number = DOCUMENTATION_LIMITS.field, locale: DocumentationLocale = 'en') => {
  if (typeof value !== 'string' || value.length > limit) throw new Error(locale === 'sv' ? 'Texten överskrider den angivna längdgränsen.' : 'Input exceeds the documented length limit.')
  return value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
}
function dateOrEmpty(value: string, locale: DocumentationLocale = 'en'): string {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value) throw new Error(locale === 'sv' ? 'Ange ett verkligt datum med formatet ÅÅÅÅ-MM-DD.' : 'Enter a real date in YYYY-MM-DD format.')
  return value
}
const required = (value: string, label: string) => { if (!value) throw new Error(label); return value }
const markdown = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\\`*_{}\[\]()#+!|]/g, '\\$&')
const text = (sv: string, en: string, lang: DocumentationLocale) => lang === 'sv' ? sv : en
export function buildChecklistReport(input: ChecklistInput, locale: DocumentationLocale = 'sv'): ChecklistReport {
  const scope = required(clean(input.scope, DOCUMENTATION_LIMITS.field, locale), text('Ange vad du har testat.', 'Describe what you tested.', locale))
  const environment = clean(input.environment, DOCUMENTATION_LIMITS.field, locale)
  const reviewedOn = dateOrEmpty(input.reviewedOn, locale)
  const seen = new Set<string>()
  const observations = input.observations.map(item => {
    if (!CHECKLIST.some(check => check.id === item.id) || seen.has(item.id) || !validStatuses.has(item.status)) throw new Error(text('Ogiltig eller upprepad kontrollpunkt.', 'Invalid or repeated checklist item.', locale))
    seen.add(item.id)
    return { id: item.id, status: item.status, notes: clean(item.notes, DOCUMENTATION_LIMITS.notes, locale) }
  })
  for (const check of CHECKLIST) if (!seen.has(check.id)) observations.push({ id: check.id, status: 'not-tested', notes: '' })
  const summary = { 'not-tested': 0, pass: 0, fail: 0, review: 0 }
  observations.forEach(item => { summary[item.status]++ })
  return { version: 1, locale, scope, reviewedOn: reviewedOn || null, environment, observations, summary, limitation: text('Detta är dina observationer inom angiven avgränsning, inte en fullständig utvärdering eller ett intyg om efterlevnad.', 'These are your observations within the stated scope, not a complete evaluation or certification of compliance.', locale) }
}
export function checklistMarkdown(report: ChecklistReport): string {
  const lang = report.locale
  const labels: Record<CheckStatus, LocalisedText> = {
    'not-tested': { sv: 'Inte testat', en: 'Not tested' }, pass: { sv: 'Inga problem observerade', en: 'No issue observed' }, fail: { sv: 'Problem observerat', en: 'Issue observed' }, review: { sv: 'Behöver granskas', en: 'Needs review' },
  }
  return [`# ${text('Underlag för egna tillgänglighetskontroller', 'Accessibility self-check record', lang)}`, '', `${text('Avgränsning', 'Scope', lang)}: ${markdown(report.scope)}`, `${text('Testdatum', 'Test date', lang)}: ${report.reviewedOn || text('Inte angivet', 'Not recorded', lang)}`, `${text('Miljö', 'Environment', lang)}: ${markdown(report.environment) || text('Inte angiven', 'Not recorded', lang)}`, '', report.limitation, ...report.observations.flatMap(item => ['', `## ${CHECKLIST.find(check => check.id === item.id)!.title[lang]}`, labels[item.status][lang], markdown(item.notes) || text('Inga anteckningar.', 'No notes.', lang)]), '', `Source: ${DOCUMENTATION_SOURCES.checks.url}`].join('\n')
}

export type InformationKind = 'public-sector' | 'eaa-service' | 'voluntary'
export type AssessmentStatus = 'not-assessed' | 'partial' | 'not-conformant' | 'conformant'
export type InformationInput = {
  kind: InformationKind; organisation: string; scope: string; contact: string; feedbackUrl: string
  limitations: string; alternatives: string; reviewDate: string; updatedDate: string; method: string
  assessmentStatus: AssessmentStatus; assessmentConfirmed: boolean; exemptions: string
  serviceDescription: string; requirements: string; howMet: string; qualityAssurance: string
}
export const EMPTY_INFORMATION: InformationInput = { kind: 'voluntary', organisation: '', scope: '', contact: '', feedbackUrl: '', limitations: '', alternatives: '', reviewDate: '', updatedDate: '', method: '', assessmentStatus: 'not-assessed', assessmentConfirmed: false, exemptions: '', serviceDescription: '', requirements: '', howMet: '', qualityAssurance: '' }
export type InformationDraft = { version: 1; kind: InformationKind; locale: DocumentationLocale; markdown: string; data: InformationInput; warnings: string[]; sources: { title: string; url: string }[] }
export function generateInformationDraft(input: InformationInput, locale: DocumentationLocale = 'sv'): InformationDraft {
  if (!['public-sector', 'eaa-service', 'voluntary'].includes(input.kind)) throw new Error(text('Välj en dokumenttyp som stöds.', 'Choose a supported document type.', locale))
  const fields = ['organisation', 'scope', 'contact', 'feedbackUrl', 'limitations', 'alternatives', 'method', 'exemptions', 'serviceDescription', 'requirements', 'howMet', 'qualityAssurance'] as const
  const data = { ...input }
  for (const key of fields) data[key] = clean(input[key], DOCUMENTATION_LIMITS.field, locale)
  if (fields.reduce((sum, key) => sum + data[key].length, 0) > DOCUMENTATION_LIMITS.total) throw new Error(text('De sammanlagda uppgifterna är för långa.', 'The combined input is too large.', locale))
  data.reviewDate = dateOrEmpty(input.reviewDate, locale)
  data.updatedDate = dateOrEmpty(input.updatedDate, locale)
  const message = (sv: string, en: string) => text(sv, en, locale)
  required(data.organisation, message('Ange organisation.', 'Enter the organisation.'))
  required(data.scope, message('Beskriv dokumentets avgränsning.', 'Describe the document scope.'))
  required(data.contact, message('Ange ett sätt att få hjälp eller kontakta er.', 'Enter a way to get help or contact you.'))
  if (data.feedbackUrl) {
    let url: URL
    try { url = new URL(data.feedbackUrl) } catch { throw new Error(message('Ange en giltig HTTP(S)-adress till meddelandefunktionen.', 'Enter a valid HTTP(S) feedback URL.')) }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error(message('Meddelandefunktionen behöver en HTTP(S)-adress utan inloggningsuppgifter.', 'The feedback function needs an HTTP(S) URL without credentials.'))
  }
  const warnings = [message('Utkast för granskning. Verktyget har inte fastställt lagens tillämplighet eller dokumentets fullständighet.', 'Draft for review. The tool has not determined legal applicability or document completeness.')]
  const sections: [string, string][] = []
  const missing = message('Inte angivet. Bedöm och komplettera före publicering.', 'Not supplied. Assess and complete before publication.')
  const add = (sv: string, en: string, value: string) => sections.push([message(sv, en), value || missing])
  let title: string
  let sources: InformationDraft['sources']
  if (input.kind === 'public-sector') {
    title = message('Utkast: tillgänglighetsredogörelse enligt DOS-lagen', 'Draft: Swedish public-sector accessibility statement')
    required(data.feedbackUrl, message('Ange adressen till en tillgänglig meddelandefunktion. Enbart e-post är inte tillräckligt enligt Diggs vägledning.', 'Provide an accessible feedback function URL. Email alone is insufficient under Digg guidance.'))
    required(data.reviewDate, message('Ange datum för den faktiska bedömningen.', 'Enter the date of the actual assessment.'))
    required(data.updatedDate, message('Ange datum för dokumentets faktiska översyn.', 'Enter the actual statement review date.'))
    required(data.method, message('Beskriv den bedömning som har gjorts.', 'Describe the assessment performed.'))
    if (!['partial', 'not-conformant', 'conformant'].includes(data.assessmentStatus) || data.assessmentConfirmed !== true) throw new Error(message('Ange och bekräfta er egen genomförda bedömning. En skanning avgör inte statusen.', 'Supply and confirm your own completed assessment. A scan cannot determine the status.'))
    const status: Record<Exclude<AssessmentStatus, 'not-assessed'>, LocalisedText> = { partial: { sv: 'delvis förenlig', en: 'partially conformant' }, 'not-conformant': { sv: 'inte förenlig', en: 'not conformant' }, conformant: { sv: 'helt förenlig', en: 'fully conformant' } }
    add('Organisationens egen bedömning', 'Organisation’s own assessment', message(`Organisationen uppger att tjänsten är ${status[data.assessmentStatus as Exclude<AssessmentStatus, 'not-assessed'>].sv} med de tillämpliga kraven. Detta är organisationens inmatade bedömning, inte Legiblys slutsats.`, `The organisation reports that the service is ${status[data.assessmentStatus as Exclude<AssessmentStatus, 'not-assessed'>].en} with applicable requirements. This is the organisation’s supplied assessment, not a conclusion by Legibly.`))
    add('Otillgängligt innehåll och skäl', 'Inaccessible content and reasons', data.limitations)
    add('Tillgängliga alternativ', 'Accessible alternatives', data.alternatives)
    add('Åberopade undantag och bedömning', 'Claimed exceptions and supporting assessment', data.exemptions)
    add('Bedömningens datum och metod', 'Assessment date and method', `${data.reviewDate}\n${data.method}`)
    add('Senaste översyn av dokumentet', 'Latest review of this document', data.updatedDate)
    add('Meddela brister eller begär tillgängliggörande', 'Report barriers or request accessible content', `${data.feedbackUrl}\n${data.contact}`)
    sections.push([message('Anmälan till Digg', 'Complaint to Digg'), message('Om du inte får ett tillfredsställande svar kan du anmäla bristande tillgänglighet till Digg. Diggs anmälningsfunktion:', 'If the response is unsatisfactory, you can report accessibility barriers to Digg. Digg complaint function:') + `\n${DOCUMENTATION_SOURCES.complaint.url}`])
    warnings.push(message('Gäller svenska aktörer som omfattas av DOS-lagen. Granska att status, undantag, alternativ och meddelandefunktion är korrekta och att själva redogörelsen är tillgänglig.', 'For Swedish organisations covered by the DOS Act. Review the status, exceptions, alternatives, feedback function and accessibility of the statement itself.'))
    sources = [DOCUMENTATION_SOURCES.publicStatement, DOCUMENTATION_SOURCES.complaint]
  } else if (input.kind === 'eaa-service') {
    title = message('Utkast: information om tjänstens tillgänglighet', 'Draft: service accessibility information')
    for (const key of ['serviceDescription', 'requirements', 'howMet', 'qualityAssurance'] as const) required(data[key], message('Beskriv tjänsten, tillämpliga krav, hur de uppfylls och hur ni kontrollerar det.', 'Describe the service, applicable requirements, how they are met and how this is checked.'))
    add('Tjänsten och hur den används', 'The service and how it is used', data.serviceDescription)
    add('Tillämpliga tillgänglighetskrav', 'Applicable accessibility requirements', data.requirements)
    add('Organisationens beskrivning av hur kraven uppfylls', 'Organisation’s explanation of how requirements are met', data.howMet)
    add('Kontroller och kvalitetssäkring', 'Checks and quality assurance', data.qualityAssurance)
    add('Kända begränsningar och stöd', 'Known limitations and support', data.limitations)
    add('Tillgängliga alternativ', 'Accessible alternatives', data.alternatives)
    add('Åberopade undantag och berörda krav', 'Claimed exceptions and affected requirements', data.exemptions)
    if (data.reviewDate || data.method) add('Uppgifter om genomförd granskning', 'Details of completed review', [data.reviewDate, data.method].filter(Boolean).join('\n'))
    add('Kontakt och tillgång till informationen', 'Contact and access to this information', [data.contact, data.feedbackUrl].filter(Boolean).join('\n'))
    warnings.push(message('Utkastet utgår från svenska PTS vägledning. Kontrollera relevant myndighet och nationella regler om tjänsten omfattas av ett annat lands genomförande.', 'This draft follows Swedish PTS guidance. Check the relevant authority and national requirements if another country’s implementation applies.'))
    warnings.push(message('EAA gäller specificerade produkter och konsumenttjänster, inte alla företagswebbplatser. Tjänster från mikroföretag kan vara undantagna; andra skyldigheter och övergångsregler kan gälla.', 'The EAA covers specified products and consumer services, not every business website. Services supplied by microenterprises may be exempt; other obligations and transition provisions may apply.'))
    warnings.push(message('Ordna tillgänglig information i tal och skrift, i de allmänna villkoren eller motsvarande och tillsammans med tjänsten. Detta textutkast ordnar inte dessa kanaler och ska hållas aktuellt så länge tjänsten tillhandahålls.', 'Arrange accessible written and oral information, in general terms or an equivalent document and alongside the service. This text draft does not provide those channels and must be maintained while the service is supplied.'))
    sources = [DOCUMENTATION_SOURCES.eaaInformation, DOCUMENTATION_SOURCES.eaaScope]
  } else {
    title = message('Utkast: frivillig tillgänglighetsinformation', 'Draft: voluntary accessibility information')
    add('Vad vi har granskat', 'What we have reviewed', [data.reviewDate, data.method].filter(Boolean).join('\n'))
    add('Kända begränsningar', 'Known limitations', data.limitations)
    add('Alternativ och hjälp', 'Alternatives and help', [data.alternatives, data.contact].filter(Boolean).join('\n'))
    if (data.feedbackUrl) add('Lämna synpunkter', 'Send feedback', data.feedbackUrl)
    warnings.push(message('Frivillig information ersätter inte en lagstadgad redogörelse eller tjänsteinformation när sådan krävs. Inga påståenden om full efterlevnad har lagts till.', 'Voluntary information does not replace a statutory statement or service information where required. No claim of full compliance has been added.'))
    sources = [DOCUMENTATION_SOURCES.checks]
  }
  const output = [`# ${title}`, '', `**${message('UTKAST FÖR GRANSKNING', 'DRAFT FOR REVIEW')}**`, '', `${message('Organisation', 'Organisation')}: ${markdown(data.organisation)}`, `${message('Avgränsning', 'Scope')}: ${markdown(data.scope)}`, ...sections.flatMap(([heading, value]) => ['', `## ${heading}`, markdown(value)]), '', `## ${message('Att kontrollera före publicering', 'Review before publication')}`, ...warnings.map(warning => `- ${warning}`), '', `## ${message('Källor', 'Sources')}`, ...sources.map(source => `- ${source.title}: ${source.url}`)].join('\n')
  return { version: 1, kind: input.kind, locale, markdown: output, data, warnings, sources }
}
