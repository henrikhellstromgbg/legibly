import assert from 'node:assert/strict'
import test from 'node:test'
import { createReport, guidanceFor } from './report.ts'
import { VIEWPORTS, type PageScan } from './scan-types.ts'

function page(url: string, status: PageScan['status'] = 'completed'): PageScan {
  return {
    schemaVersion: 1, url, finalUrl: url, scannedAt: '2026-11-29T00:00:00.000Z', status,
    viewport: VIEWPORTS.desktop, state: 'initial page state',
    engine: { name: 'axe-core', version: '4.11.2', tags: ['wcag2a'] },
    violations: status === 'completed' ? [{
      id: 'button-name', title: 'Buttons must have discernible text', description: 'A name is required',
      impact: 'critical', helpUrl: 'https://dequeuniversity.com/rules/axe/4.11/button-name',
      tags: ['wcag2a'], count: 2,
      nodes: [{ target: ['nav > button'], html: '<button></button>', failureSummary: 'Element has no accessible name' }],
      guidance: guidanceFor('button-name'),
    }] : [],
    incomplete: [], passes: status === 'completed' ? [{ id: 'html-has-lang', title: 'Page has a language' }] : [],
    failedRuleCount: status === 'completed' ? 1 : 0, affectedElementCount: status === 'completed' ? 2 : 0,
    notTested: ['Closed dialogs'], durationMs: 100, metrics: { requests: 1, bytes: 100 },
  }
}

test('groups repeated rules across pages without losing per-page evidence', () => {
  const report = createReport([page('https://example.com/a'), page('https://example.com/b')])
  assert.equal(report.groups.length, 1)
  assert.equal(report.groups[0].key, 'rule:button-name')
  assert.equal(report.groups[0].occurrences.length, 2)
  assert.equal(report.groups[0].affectedElements, 4)
  assert.equal(report.summary.failedRules, 1)
  assert.equal(report.summary.affectedElements, 4)
  assert.equal(report.summary.passedChecks, 2)
  assert.deepEqual(report.scope.notTested, ['Closed dialogs'])
})

test('repeated input observations do not duplicate a finding task or occurrence', () => {
  const observation = page('https://example.com/a')
  const report = createReport([observation, observation])
  assert.equal(report.groups.length, 1)
  assert.equal(report.groups[0].occurrences.length, 1)
  assert.equal(report.groups[0].affectedElements, 2)
  assert.equal(report.summary.completed, 1)
  assert.equal(report.summary.passedChecks, 1)
})

test('failed pages retain coverage errors and never contribute passes or violations', () => {
  const failed = page('https://example.com/fail', 'timeout')
  failed.error = 'Timed out'
  const report = createReport([page('https://example.com/a'), failed])
  assert.equal(report.summary.failed, 1)
  assert.equal(report.summary.completed, 1)
  assert.equal(report.summary.passedChecks, 1)
  assert.equal(report.groups[0].occurrences.length, 1)
  assert.equal(report.pages[1].error, 'Timed out')
  assert.ok(report.scope.selectedUrls.includes(failed.url))
})

test('a zero-failure report retains incomplete checks and untested scope', () => {
  const result = page('https://example.com/a')
  result.incomplete = result.violations
  result.violations = []
  result.failedRuleCount = 0
  result.affectedElementCount = 0
  const report = createReport([result])
  assert.equal(report.summary.failedRules, 0)
  assert.equal(report.summary.reviewChecks, 1)
  assert.deepEqual(report.scope.notTested, ['Closed dialogs'])
  assert.equal('compliant' in report, false)
  assert.equal('risk' in report, false)
})
