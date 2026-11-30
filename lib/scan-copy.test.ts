import assert from 'node:assert/strict'
import test from 'node:test'
import { scanRequestMessage } from './i18n/scan-copy.ts'
test('scan start timeouts have useful localized messages instead of raw abort text', () => {
  for (const issue of [new DOMException('signal timed out', 'TimeoutError'), new Error('signal timed out')]) {
    assert.match(scanRequestMessage(issue, 'sv'), /Försök igen/)
    assert.match(scanRequestMessage(issue, 'en'), /try again/)
    assert.doesNotMatch(scanRequestMessage(issue, 'sv'), /signal timed out/)
  }
  assert.equal(scanRequestMessage(new Error('Usage budget reached.'), 'en'), 'Usage budget reached.')
})
