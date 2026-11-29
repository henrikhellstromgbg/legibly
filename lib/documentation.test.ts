import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHECKLIST, DEFAULT_SPACING, DOCUMENTATION_LIMITS, EMPTY_INFORMATION, SPACING_PRESET, REFLOW_WIDTH, applySpacingPreset,
  buildChecklistReport, checklistMarkdown, generateInformationDraft, hasPreviewOverflow,
  spacingSettings, spacingStyles,
} from './documentation.ts'
import type { InformationInput } from './documentation.ts'

const base = (): InformationInput => ({ ...EMPTY_INFORMATION, organisation: 'Exempel organisation', scope: 'Webbplatsens kontakt- och informationssidor', contact: 'Kontakt via vårt supportformulär eller 010-1234567' })
const publicInput = (): InformationInput => ({ ...base(), kind: 'public-sector', feedbackUrl: 'https://example.com/feedback', reviewDate: '2026-11-28', updatedDate: '2026-11-29', method: 'Egen granskning av namngivna sidor med tangentbord och skärmläsare.', assessmentStatus: 'partial', assessmentConfirmed: true, limitations: 'Videon på startsidan saknar textning. Den äldre filmen granskas.', alternatives: 'Skriftligt innehåll finns på samma sida.' })

test('spacing preset matches the four WCAG1.4.12 values and requested320px reflow width', () => {
  assert.deepEqual(SPACING_PRESET, { lineHeight: 1.5, paragraphSpacing: 2, letterSpacing: 0.12, wordSpacing: 0.16 })
  assert.equal(REFLOW_WIDTH, 320)
  const style = spacingStyles(spacingSettings({ ...SPACING_PRESET, width: REFLOW_WIDTH }))
  assert.equal(style.lineHeight, 1.5)
  assert.equal(style.paragraphMargin, '2em')
  assert.equal(style.letterSpacing, '0.12em')
  assert.equal(style.wordSpacing, '0.16em')
  assert.equal(style.width, '320px')
  assert.deepEqual(spacingSettings(), DEFAULT_SPACING)
  const changed = applySpacingPreset({ ...DEFAULT_SPACING, fontSize: 30, width: 960 })
  assert.equal(changed.fontSize, 30, 'Text spacing must not secretly shrink the font')
  assert.equal(changed.width, 960, 'Text spacing and reflow are independent checks')
})
test('spacing rejects invalid/extreme values and overflow is a bounded measurement, not a legal result', () => {
  for (const settings of [{ width: 0 }, { width: Infinity }, { fontSize: NaN }, { letterSpacing: -1 }, { wordSpacing: 100 }]) assert.throws(() => spacingSettings(settings))
  assert.equal(hasPreviewOverflow(320, 320), false)
  assert.equal(hasPreviewOverflow(320, 321), false)
  assert.equal(hasPreviewOverflow(320, 323), true)
  assert.equal(hasPreviewOverflow(0, 200), false)
  assert.equal(hasPreviewOverflow(320, Infinity), false)
})
test('empty checklist records stay untested and do not invent a test date or conformance score', () => {
  const report = buildChecklistReport({ scope: 'Contact page, initial state', reviewedOn: '', environment: '', observations: [] }, 'en')
  assert.equal(report.reviewedOn, null)
  assert.equal(report.summary['not-tested'], CHECKLIST.length)
  assert.equal(report.summary.pass, 0)
  assert.match(report.limitation, /not a complete evaluation/)
  assert.equal('score' in report, false)
  assert.equal('compliant' in report, false)
})
test('checklist validates status/IDs/dates/limits and preserves actual evidence', () => {
  const input = { scope: 'Contact page', reviewedOn: '2026-11-28', environment: 'Firefox + keyboard', observations: [{ id: 'focus', status: 'fail' as const, notes: 'Focus is hidden behind the header.' }] }
  const report = buildChecklistReport(input, 'en')
  assert.equal(report.summary.fail, 1)
  assert.equal(report.summary['not-tested'], CHECKLIST.length - 1)
  assert.equal(report.observations[0].notes, input.observations[0].notes)
  assert.match(checklistMarkdown(report), /Issue observed/)
  assert.throws(() => buildChecklistReport({ ...input, scope: '' }))
  assert.throws(() => buildChecklistReport({ ...input, reviewedOn: '2026-02-30' }))
  assert.throws(() => buildChecklistReport({ ...input, observations: [...input.observations, ...input.observations] }))
  assert.throws(() => buildChecklistReport({ ...input, observations: [{ ...input.observations[0], id: 'invented' }] }))
  assert.throws(() => buildChecklistReport({ ...input, observations: [{ ...input.observations[0], notes: 'x'.repeat(DOCUMENTATION_LIMITS.notes + 1) }] }))
})
test('Markdown exports escape injected HTML, headings and links while JSON retains explicit original input', () => {
  const unsafe = '<script>alert(1)</script>\n# Invented claim\n[click](javascript:alert(1))'
  const report = buildChecklistReport({ scope: unsafe, reviewedOn: '', environment: '', observations: [] })
  const output = checklistMarkdown(report)
  assert.ok(!output.includes('<script>'))
  assert.match(output, /&lt;script&gt;/)
  assert.ok(output.includes('\\# Invented claim'))
  assert.ok(!output.includes('[click](javascript:'))
  assert.equal(JSON.parse(JSON.stringify(report)).scope, unsafe)
})
test('voluntary drafts never invent full compliance, dates, assessment or absence of limitations', () => {
  const draft = generateInformationDraft(base(), 'en')
  assert.equal(draft.kind, 'voluntary')
  assert.match(draft.markdown, /DRAFT FOR REVIEW/)
  assert.match(draft.markdown, /Not supplied/)
  assert.match(draft.markdown, /No claim of full compliance has been added/)
  assert.equal(draft.data.reviewDate, '')
  assert.ok(!draft.markdown.includes('2026-11-29'))
  assert.ok(!draft.markdown.includes('No known limitations'))
})
test('public-sector statement requires an actual confirmed assessment and accessible feedback function', () => {
  const input = publicInput()
  for (const changes of [{ feedbackUrl: '' }, { feedbackUrl: 'mailto:help@example.com' }, { feedbackUrl: 'javascript:alert(1)' }, { method: '' }, { reviewDate: '' }, { updatedDate: '' }, { assessmentConfirmed: false }, { assessmentStatus: 'not-assessed' as const }]) assert.throws(() => generateInformationDraft({ ...input, ...changes }, 'en'))
  const draft = generateInformationDraft(input, 'en')
  assert.match(draft.markdown, /Swedish public-sector/)
  assert.match(draft.markdown, /partially conformant/)
  assert.match(draft.markdown, /organisation’s supplied assessment, not a conclusion by Legibly/)
  assert.match(draft.markdown, /https:\/\/www.digg.se\/tdosanmalan/)
  assert.ok(draft.sources.some(source => source.title.startsWith('Digg:')))
})
test('even an explicitly supplied full assessment is attributed to the organisation, never inferred', () => {
  const draft = generateInformationDraft({ ...publicInput(), assessmentStatus: 'conformant' }, 'en')
  assert.match(draft.markdown, /organisation reports/)
  assert.match(draft.markdown, /not a conclusion by Legibly/)
  assert.throws(() => generateInformationDraft({ ...publicInput(), assessmentStatus: 'conformant', assessmentConfirmed: false }, 'en'))
})
test('EAA information is a distinct template and requires service/requirements/evidence/assurance descriptions', () => {
  const input: InformationInput = { ...base(), kind: 'eaa-service', serviceDescription: 'Online shop for consumers.', requirements: 'Applicable requirements are assessed for the purchasing flow.', howMet: 'Keyboard tests and documented component checks.', qualityAssurance: 'Release checks and issue follow-up.' }
  const draft = generateInformationDraft(input, 'en')
  assert.match(draft.markdown, /service accessibility information/)
  assert.match(draft.markdown, /not every business website/)
  assert.match(draft.markdown, /written and oral information/)
  assert.match(draft.markdown, /maintained while the service is supplied/)
  assert.ok(!draft.markdown.includes('Complaint to Digg'))
  for (const key of ['serviceDescription', 'requirements', 'howMet', 'qualityAssurance'] as const) assert.throws(() => generateInformationDraft({ ...input, [key]: '' }, 'en'))
})
test('draft builder bounds inputs, validates real dates and credentials-free HTTP feedback URLs', () => {
  assert.throws(() => generateInformationDraft({ ...base(), organisation: '' }))
  assert.throws(() => generateInformationDraft({ ...base(), contact: '' }))
  assert.throws(() => generateInformationDraft({ ...base(), feedbackUrl: 'https://user:password@example.com' }))
  assert.throws(() => generateInformationDraft({ ...base(), reviewDate: '2026-13-01' }))
  assert.throws(() => generateInformationDraft({ ...base(), limitations: 'x'.repeat(DOCUMENTATION_LIMITS.field + 1) }))
  const draft = generateInformationDraft({ ...base(), organisation: '<img src=x onerror=alert(1)>', scope: '# fake heading\n[link](javascript:evil)' })
  assert.ok(!draft.markdown.includes('<img'))
  assert.ok(!draft.markdown.includes('[link](javascript:'))
  assert.equal(draft.data.organisation, '<img src=x onerror=alert(1)>')
})
test('all checklist items and draft warnings have useful Swedish and English text', () => {
  assert.equal(new Set(CHECKLIST.map(item => item.id)).size, CHECKLIST.length)
  for (const item of CHECKLIST) for (const locale of ['sv', 'en'] as const) {
    assert.ok(item.title[locale].length > 10)
    assert.ok(item.procedure[locale].length > 50)
    assert.ok(item.evidence[locale].length > 20)
  }
  const sv = generateInformationDraft(base(), 'sv')
  assert.match(sv.markdown, /UTKAST FÖR GRANSKNING/)
  assert.match(sv.markdown, /Inte angivet/)
})
