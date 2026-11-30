import test from 'node:test'
import assert from 'node:assert/strict'
import { auditProductSource } from '../scripts/check-ui-boundaries.mjs'

test('UI boundary rejects raw controls, inline layout and unstyled escape hatches', () => {
  const issues = auditProductSource('Example.tsx', '<button style={{padding:12}} unstyled>Save</button>')
  assert.equal(issues.length, 4)
  assert.equal(auditProductSource('Example.tsx', '<Button variant="unstyled">{label}</Button>').length, 1)
  assert.equal(auditProductSource('Example.tsx', "const label = sv ? 'Spara resultat' : 'Save result'").length, 1)
  assert.equal(auditProductSource('Example.tsx', '<Button>Save</Button>').length, 1)
  assert.equal(auditProductSource('Example.tsx', '<Input aria-label="Name"/>').length, 1)
})
test('UI boundary accepts semantic content, library components, catalog copy and data limits', () => {
  assert.deepEqual(auditProductSource('Example.tsx', '<main><h1>{uiCopy("title",sv)}</h1><Input maxLength={limit}/><Button onClick={save}>{label}</Button></main>'), [])
})
