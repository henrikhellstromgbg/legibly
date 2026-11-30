import Link from 'next/link'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { localeForHeaders } from '@/lib/site'
import { TOOL_EXAMPLES } from '@/lib/tool-examples'

export const metadata: Metadata = {
  title: 'Legibly demo', description: null, robots: { index: false, follow: false },
  alternates: { canonical: null, languages: {} }, openGraph: null, twitter: null,
}
/** Deliberate scanner fixture. Never use this page as an accessible product template. */
export default async function DemoPage() {
  const sv = localeForHeaders(await headers()) === 'sv'
  return <main className="editorial" data-legibly-demo>
    <h1>{sv ? 'Demosida med avsiktliga fel' : 'Demo page with deliberate issues'}</h1>
    <p>{sv ? 'Det här är en testsida för Legiblys verktyg. Felen nedan är avsiktliga och innehållet är påhittat.' : 'This is a test page for Legibly’s tools. The issues below are deliberate and all content is fictional.'}</p>
    <h3>{sv ? 'En rubriknivå saknas' : 'A heading level is skipped'}</h3>
    <p>{sv ? 'Rubriken ovan hoppar från nivå ett till nivå tre.' : 'The heading above jumps from level one to level three.'}</p>
    {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- Intentional missing-alt scanner fixture. */}
    <img src="/examples/diagram.svg" width="240" height="120" />
    {/* eslint-disable-next-line @next/next/no-img-element -- A decorative empty-alt image is an intentional comparison fixture. */}
    <img src="/tool-icons/vanlig-text.svg" alt="" width="240" height="100" />
    <p><Link prefetch={false} href="/tools/lix">{sv ? 'Läs mer' : 'Read more'}</Link></p>
    <p><Link prefetch={false} href="/tools/contrast">{sv ? 'Läs mer' : 'Read more'}</Link></p>
    <p>{sv ? 'Fältet nedan saknar etikett. Det skickas ingenstans.' : 'The field below has no label. Nothing is submitted.'}</p>
    <input type="text" autoComplete="off" />
    <p><Link prefetch={false} href="/exempel/den-har-sidan-finns-inte">{sv ? 'En trasig exempellänk' : 'A broken example link'}</Link></p>
    <h2>{sv ? 'En tung exempeltext' : 'A dense example passage'}</h2>
    <p>{TOOL_EXAMPLES.lix.sv.initial}</p>
    <p>{sv ? 'Den svenska texten behålls även på den engelska sidan så att LIX-beräkningen blir densamma.' : 'The passage stays in Swedish on both language sites so its LIX calculation remains the same.'}</p>
  </main>
}
