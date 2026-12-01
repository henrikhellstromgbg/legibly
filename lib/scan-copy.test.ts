import assert from 'node:assert/strict'
import test from 'node:test'
import { scanRequestMessage } from './i18n/scan-copy.ts'
test('scan start timeouts have useful localized messages instead of raw abort text', () => {
  for (const issue of [new DOMException('signal timed out', 'TimeoutError'), new Error('signal timed out')]) {
    assert.match(scanRequestMessage(issue, 'sv'), /Försök igen/)
    assert.match(scanRequestMessage(issue, 'en'), /try again/)
    assert.doesNotMatch(scanRequestMessage(issue, 'sv'), /signal timed out/)
  }
  assert.match(scanRequestMessage(new Error('Usage budget reached.'), 'en'), /free scan limit/)
})

test('quota, queue and private report errors use the selected language across scan entry points', () => {
  for (const message of ['Scan allowance reached. Please wait for the next allowance period.', 'Free scan budget exhausted.']) {
    assert.match(scanRequestMessage(new Error(message), 'sv'), /kostnadsfria skanningar/)
    assert.match(scanRequestMessage(new Error(message), 'en'), /free scan limit/)
  }
  assert.match(scanRequestMessage(new Error('The queue is full.'), 'sv'), /kön är full/)
  assert.match(scanRequestMessage(new Error('Scan not found or expired.'), 'sv'), /gått ut/)
  assert.match(scanRequestMessage(new Error('The isolated scanner could not complete this check. Please try again later.'), 'sv'), /kunde inte slutföras/)
})
