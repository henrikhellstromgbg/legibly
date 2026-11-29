import test from 'node:test'
import assert from 'node:assert/strict'
import { ambiguousLink, headingWarnings } from './page-inspection.ts'

test('heading prompts preserve order and remain explicitly heuristic', () => {
  const warnings = headingWarnings([{ level: 1, text: 'Page', selector: 'h1', html: '<h1>Page</h1>' }, { level: 3, text: '', selector: 'h3', html: '<h3></h3>' }])
  assert.equal(warnings.length, 2)
  assert.ok(warnings.every(warning => warning.kind === 'heuristic'))
  assert.match(warnings[1].message, /from 1 to 3/)
  assert.equal(headingWarnings([{ level: 1, text: 'Page', selector: 'h1', html: '' }, { level: 2, text: 'Section', selector: 'h2', html: '' }]).length, 0)
  assert.match(headingWarnings([])[0].message, /No exposed/)
})
test('ambiguous text detection supports Swedish and English without declaring inaccessible links', () => {
  for (const name of ['Läs mer', 'click here', 'Learn more…', 'HÄR']) assert.equal(ambiguousLink(name), true)
  for (const name of [null, '', 'Read more about our pricing', 'Läs mer om tillgänglighet']) assert.equal(ambiguousLink(name), false)
})

test('invalid ARIA heading levels are review prompts instead of NaN or silent passes',()=>{
 const result=headingWarnings([{level:0,text:'Heading',selector:'[role=heading]',html:'<div role="heading" aria-level="bad">Heading</div>'}])
 assert.ok(result.some(warning=>warning.message.includes('invalid or missing')))
})
