import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { socialMetadata } from './social.ts'
import { articleMetadata, publishedArticles } from './articles.ts'

test('public social metadata uses the canonical locale origin and a real landscape card', () => {
  for (const locale of ['sv', 'en'] as const) {
    const origin = locale === 'sv' ? 'https://legibly.se' : 'https://legibly.eu'
    const metadata = socialMetadata(locale, 'Page title', 'Page description', '/tools/contrast')
    const og = metadata.openGraph as { title: string; description: string; url: string; locale: string; images: { url: string; width: number; height: number; alt: string }[] }
    assert.equal(og.title, 'Page title')
    assert.equal(og.description, 'Page description')
    assert.equal(og.url, `${origin}/tools/contrast`)
    assert.equal(og.locale, locale === 'sv' ? 'sv_SE' : 'en_GB')
    assert.equal(og.images[0].url, `${origin}/social/legibly-${locale}.png`)
    assert.equal(og.images[0].width, 1200)
    assert.equal(og.images[0].height, 630)
    assert.ok(og.images[0].alt.includes('Legibly'))
    assert.equal((metadata.twitter as { card: string }).card, 'summary_large_image')
    const image = fs.readFileSync(new URL(`../public/social/legibly-${locale}.png`, import.meta.url))
    assert.equal(image.subarray(1, 4).toString(), 'PNG')
    assert.equal(image.readUInt32BE(16), 1200)
    assert.equal(image.readUInt32BE(20), 630)
    assert.ok(image.length < 5_000_000)
  }
})

test('private paths, input parameters and foreign origins cannot become public social metadata', () => {
  for (const path of ['/report/private-id', '/share/token', '/results', '/dashboard', '/verify-email', '/api/scan', '//example.org', 'https://example.org', '/tools/lix?text=private', '/tools/lix#private']) {
    assert.deepEqual(socialMetadata('sv', 'Private title', 'Private text', path), { openGraph: null, twitter: null })
  }
})

test('published article cards retain article identity, dates and locale image', () => {
  for (const locale of ['sv', 'en'] as const) {
    const article = publishedArticles(locale)[0]
    assert.ok(article)
    const metadata = articleMetadata(article)
    const og = metadata.openGraph as { type: string; title: string; publishedTime: string; images: { url: string }[] }
    assert.equal(og.type, 'article')
    assert.equal(og.title, article.title)
    assert.equal(og.publishedTime, article.publishedAt)
    assert.equal(og.images[0].url, `${locale === 'sv' ? 'https://legibly.se' : 'https://legibly.eu'}/social/legibly-${locale}.png`)
    assert.equal((metadata.twitter as { title: string }).title, article.title)
  }
})
