/** Rebuild the two public brand cards with Next's installed, bundled renderer/font. */
import React from 'react'
import { ImageResponse } from 'next/og.js'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const font = await readFile(join(dirname(require.resolve('next/package.json')), 'dist/compiled/@vercel/og/Geist-Regular.ttf'))
const logo = `data:image/svg+xml;base64,${(await readFile(join(root, 'public/legibly-logo.svg'))).toString('base64')}`
const h = React.createElement
const cards = {
  sv: { domain: 'legibly.se', lines: ['Hitta problem med', 'tillgänglighet på', 'din webbplats.'], highlight: 'problem', subtitle: 'Skanna en sida. Se vad som behöver åtgärdas.' },
  en: { domain: 'legibly.eu', lines: ['Find accessibility', 'issues on your', 'website.'], highlight: 'issues', subtitle: 'Scan a page. See what needs attention.' },
}
await mkdir(join(root, 'public/social'), { recursive: true })
for (const [locale, card] of Object.entries(cards)) {
  const image = new ImageResponse(h('div', { style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', padding: '48px 64px', background: '#fff', color: '#18232c', fontFamily: 'Geist' } },
    h('img', { src: logo, width: 220, height: 70, alt: 'Legibly', style: { marginLeft: -8 } }),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 30, fontSize: 68, lineHeight: 1.08, letterSpacing: '-2px' } }, ...card.lines.map((line, index) => {
      const [before, after] = line.split(card.highlight)
      return h('div', { key: index, style: { display: 'flex' } }, line.includes(card.highlight) ? [before.trimEnd(), h('span', { key: 'highlight', style: { marginLeft: before ? 14 : 0, marginRight: after ? 14 : 0, background: 'linear-gradient(transparent 75%, #ffe17d 75%)' } }, card.highlight), after.trimStart()] : line)
    })),
    h('div', { style: { display: 'flex', marginTop: 28, fontSize: 27, color: '#526173' } }, card.subtitle),
    h('div', { style: { display: 'flex', marginTop: 'auto', fontSize: 24, color: '#526173' } }, card.domain)
  ), { width: 1200, height: 630, fonts: [{ name: 'Geist', data: font, weight: 400, style: 'normal' }] })
  await writeFile(join(root, `public/social/legibly-${locale}.png`), Buffer.from(await image.arrayBuffer()))
  console.log(`Generated ${locale}: 1200 × 630`)
}
