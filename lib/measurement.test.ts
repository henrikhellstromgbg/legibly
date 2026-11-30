import assert from 'node:assert/strict'
import test from 'node:test'
import { ARTICLES } from '../content/articles.ts'
import { measurement, prepareMetric, MEASURED_ARTICLES, type AggregateMetric } from './measurement.ts'

test('measurement requires explicit enablement, consent and an adapter; default has no effects', () => {
  const events: AggregateMetric[] = [], sink = (event: AggregateMetric) => { events.push(event) }
  const input = { event: 'tool_success', locale: 'sv', toolId: 5 }
  for (const config of [{}, { sink }, { enabled: true, sink }, { consent: true, sink }, { enabled: true, consent: true }]) assert.equal(measurement(config)(input), false)
  assert.equal(events.length, 0)
  assert.equal(measurement({ enabled: true, consent: true, sink })(input), true)
  assert.deepEqual(events, [input])
  assert.equal(measurement({ enabled: true, consent: true, sink: () => { throw Error('offline') } })(input), false)
})

test('private and unbounded fields are rejected rather than silently sent', () => {
  const base = { event: 'tool_open', locale: 'en', toolId: 1 }
  for (const [key, value] of Object.entries({ text: 'private copy', url: 'https://client.test/?token=secret', pathname: '/share/private', accountId: 'customer', error: 'private URL', referrer: 'https://client.test', screenshot: 'data:image/png' })) assert.equal(prepareMetric({ ...base, [key]: value }), null)
  for (const toolId of [0, 33, 1.5, '1', Infinity]) assert.equal(prepareMetric({ ...base, toolId }), null)
  assert.equal(prepareMetric({ ...base, event: 'tool_error', code: 'https://private.test' }), null)
  assert.equal(prepareMetric({ ...base, event: 'tool_error', code: { toString: () => 'blocked', text: 'private' } }), null)
  assert.equal(prepareMetric({ ...base, event: 'article_to_tool', articleId: 'pasted text' }), null)
  assert.equal(prepareMetric({ event: 'monitoring_interest', locale: 'sv', plan: 'customer@email.test' }), null)
})

test('prepared aggregate events use only known identifiers and fixed error categories', () => {
  assert.deepEqual(new Set(MEASURED_ARTICLES), new Set(ARTICLES.map(article => article.id)))
  for (const input of [
    { event: 'tool_error', locale: 'en', toolId: 22, code: 'blocked' },
    { event: 'article_to_tool', locale: 'sv', toolId: 5, articleId: 'lix-meaning' },
    { event: 'monitoring_interest', locale: 'en', plan: 'agency' },
    { event: 'return_use', locale: 'en', toolId: 1 },
    { event: 'tool_start', locale: 'sv', toolId: 22 },
  ]) assert.deepEqual(prepareMetric(input), input)
})
