import test from 'node:test'
import assert from 'node:assert/strict'
import { contrastRatio } from './contrast.ts'
test('WCAG sRGB contrast includes exact limits without rounding a failure into a pass', () => {
 assert.equal(contrastRatio('#000000','#ffffff'),21)
 assert.equal(contrastRatio('#ffffff','#ffffff'),1)
 assert.ok(contrastRatio('#777777','#ffffff') <4.5)
 assert.ok(contrastRatio('#767676','#ffffff') >4.5)
 assert.equal(contrastRatio('#112233','#ffffff'), contrastRatio('#ffffff','#112233'))
 assert.throws(()=>contrastRatio('red','#ffffff'))
})
