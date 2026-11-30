import test from 'node:test'
import assert from 'node:assert/strict'
import { lintCopy } from './copy-lint.ts'
import { lix, englishReadability } from './text.ts'
test('copy lint uses actual engines on prose and rejects short-label jargon too', () => {
 const visible = ['Your list', 'Paste the text here and check the result.', 'UTF-16']
 const result = lintCopy({path:'/tools/example',locale:'en',state:'empty',visible,help:[]})
 assert.equal(result.lix,lix(visible[1]).score)
 assert.equal(result.flesch,englishReadability(visible[1]).flesch)
 assert.ok(result.violations.includes('Visible jargon'))
})
test('copy lint enforces help, sentence and dash budgets but permits ranges and Flesch–Kincaid', () => {
 const result = lintCopy({path:'/tools/example',locale:'sv',state:'example',visible:['Det här är en lång text — och vi behöver faktiskt läsa den.','ord '.repeat(21)],help:['ord '.repeat(41)]})
 assert.ok(result.violations.includes('Help >40 words'))
 assert.ok(result.violations.includes('Sentence >20 words'))
 assert.ok(result.violations.includes('Prose dash'))
 assert.ok(!lintCopy({path:'/tools/example',locale:'en',state:'empty',visible:['Flesch–Kincaid uses a range of 1–100.'],help:[]}).violations.includes('Prose dash'))
})
