import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalPageUrl, discoverPages } from './crawl.ts'
import type { SafeFetchOptions, SafeFetchResult } from './network.ts'

function fixtureFetcher(routes: Record<string, string | Partial<SafeFetchResult> | Error>, calls: string[] = []) {
  return async (url: string, options?: SafeFetchOptions): Promise<SafeFetchResult> => {
    calls.push(url)
    assert.equal(new URL(url).origin, 'https://example.com')
    assert.equal(options?.method, 'GET')
    assert.equal(options?.allowedOrigin, 'https://example.com')
    assert.ok((options?.maxBytes ?? Infinity) <= 256 * 1024)
    const response = routes[url]
    if (response instanceof Error) throw response
    return { url, status: response === undefined ? 404 : 200, headers: { 'content-type': 'text/html' }, body: typeof response === 'string' ? response : '', ...(typeof response === 'object' ? response : {}) }
  }
}
const root = 'https://example.com/'

test('canonicalises page identity and rejects state-changing or non-page links', () => {
  assert.equal(canonicalPageUrl('/guide?utm_source=email&b=2&a=1#example', root), 'https://example.com/guide?a=1&b=2')
  for (const value of ['javascript:alert(1)', 'file:///tmp/a', 'https://user:secret@example.com/', '/logout', '/%64elete/item', '/checkout', '/?action=delete', '/?token=secret', '/a.pdf', 'https://example.com:8443/']) {
    assert.throws(() => canonicalPageUrl(value, root), value)
  }
})

test('bounds crawl loops, deduplicates fragments/tracking and excludes off-site/actions', async () => {
  const calls: string[] = []
  const result = await discoverPages(root, { fetcher: fixtureFetcher({
    [root]: '<a href="/a#one">a</a><a href="/a?utm_source=x">a</a><a href="https://evil.example/">offsite</a><a href="/logout">logout</a>',
    'https://example.com/a': '<a href="/">root</a><a href="/b">b</a>',
    'https://example.com/b': '<a href="/a">loop</a>',
  }, calls) })
  assert.deepEqual(result.pages.map(page => page.url), [root, 'https://example.com/a', 'https://example.com/b'])
  assert.equal(calls.filter(url => url === root).length, 1)
  assert.ok(!calls.some(url => url.includes('evil') || url.includes('logout')))
})

test('respects robots disallow with allow specificity and Legibly-specific rules', async () => {
  const calls: string[] = []
  const result = await discoverPages(root, { fetcher: fixtureFetcher({
    'https://example.com/robots.txt': 'User-agent: *\nDisallow: /\nUser-agent: Legibly\nDisallow: /private\nAllow: /private/public\n',
    [root]: '<a href="/private">private</a><a href="/private/public">public</a>',
    'https://example.com/private/public': '<p>Public</p>',
  }, calls) })
  assert.deepEqual(result.pages.map(page => page.url), [root, 'https://example.com/private/public'])
  assert.ok(!calls.includes('https://example.com/private'))
})

test('stops safely if robots cannot be fetched or explicitly blocks the start page', async () => {
  const calls: string[] = []
  const failed = await discoverPages(root, { fetcher: fixtureFetcher({ 'https://example.com/robots.txt': new Error('Timeout') }, calls) })
  assert.equal(failed.pages.length, 0)
  assert.equal(failed.failures.length, 1)
  assert.deepEqual(calls, ['https://example.com/robots.txt'])
  const blocked = await discoverPages(root, { fetcher: fixtureFetcher({ 'https://example.com/robots.txt': 'User-agent: *\nDisallow: /\n' }) })
  assert.equal(blocked.pages.length, 0)
  assert.match(blocked.failures[0].error, /disallowed/)
})

test('discovers sitemap indexes within three documents and keeps failed-page evidence', async () => {
  const calls: string[] = []
  const result = await discoverPages(root, { maxPages: 5, fetcher: fixtureFetcher({
    'https://example.com/sitemap.xml': '<sitemapindex><sitemap><loc>https://example.com/pages.xml</loc></sitemap><sitemap><loc>https://offsite.example/map.xml</loc></sitemap></sitemapindex>',
    'https://example.com/pages.xml': '<urlset><url><loc>https://example.com/a?utm_source=x</loc></url><url><loc>https://example.com/b</loc></url></urlset>',
    [root]: '<p>Root</p>', 'https://example.com/a': '<p>Page</p>',
    'https://example.com/b': { status: 503 },
  }, calls) })
  assert.equal(result.pages.length, 3)
  assert.equal(result.pages[1].source, 'sitemap')
  assert.deepEqual(result.failures, [{ url: 'https://example.com/b', error: 'Page returned 503.' }])
  assert.ok(!calls.some(url => url.includes('offsite')))
})

test('rejects XML entities, reports redirects outside scope, and honours page/depth limits', async () => {
  const result = await discoverPages(root, { maxPages: 2, maxDepth: 1, fetcher: fixtureFetcher({
    'https://example.com/sitemap.xml': '<!DOCTYPE x [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><urlset><loc>&xxe;</loc></urlset>',
    [root]: '<a href="/a">a</a><a href="/b">b</a>',
    'https://example.com/a': { url: 'https://other.example/a', body: '<p>Outside scope</p>' },
  }) })
  assert.equal(result.pages.length, 2)
  assert.ok(result.truncated)
  assert.match(result.failures[0].error, /entities/)
  assert.match(result.failures[1].error, /Cross-origin redirect/)
  await assert.rejects(discoverPages(root, { maxPages: 101 }), /between 1 and 100/)
  await assert.rejects(discoverPages(root, { maxDepth: 3 }), /depth/)
})
