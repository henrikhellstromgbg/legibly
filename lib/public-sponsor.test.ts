import assert from 'node:assert/strict'
import test from 'node:test'
import { publicSponsor } from './public-sponsor.ts'

const config = { LEGIBLY_SPONSORSHIP_ENABLED: 'true', LEGIBLY_SPONSOR_NAME: 'Example sponsor', LEGIBLY_SPONSOR_TEXT: 'Synthetic test advertisement.', LEGIBLY_SPONSOR_URL: 'https://example.com/' }

test('sponsorship is disabled by default and requires complete safe configuration', () => {
  assert.equal(publicSponsor('/guides/lix', 'article-footer', {}), null)
  assert.equal(publicSponsor('/guides/lix', 'article-footer', { ...config, LEGIBLY_SPONSORSHIP_ENABLED: 'false' }), null)
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'https://user:password@example.com', '/local']) assert.equal(publicSponsor('/guides/lix', 'article-footer', { ...config, LEGIBLY_SPONSOR_URL: url }), null)
  assert.equal(publicSponsor('/guides/lix', 'article-footer', { ...config, LEGIBLY_SPONSOR_NAME: '' }), null)
})

test('only public article/tool footer placements accept sponsorship', () => {
  for (const path of ['/dashboard', '/share/secret', '/results', '/api/scan', '/tools/contrast?input=private', '/guider', '/guides/lix/extra']) {
    assert.equal(publicSponsor(path, 'article-footer', config), null)
    assert.equal(publicSponsor(path, 'tool-footer', config), null)
  }
  assert.equal(publicSponsor('/tools/contrast', 'article-footer', config), null)
  assert.equal(publicSponsor('/guides/lix', 'tool-footer', config), null)
  assert.equal(publicSponsor('/guides/lix', 'article-footer', config)?.name, config.LEGIBLY_SPONSOR_NAME)
  assert.equal(publicSponsor('/guider/vad-betyder-lix', 'article-footer', config)?.url, config.LEGIBLY_SPONSOR_URL)
  assert.equal(publicSponsor('/tools/contrast', 'tool-footer', config)?.text, config.LEGIBLY_SPONSOR_TEXT)
})
