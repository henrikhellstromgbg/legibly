'use client'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { filterGuides, type GuideSummary, type GuideTopic } from '@/lib/guide-filter'
import type { ArticleLocale } from '@/content/article-types'

export default function GuideDirectory({ guides, locale, categories, initialQuery = '', initialTopic = 'all' }: { guides: GuideSummary[]; locale: ArticleLocale; categories: Record<GuideSummary['category'], Record<ArticleLocale, string>>; initialQuery?: string; initialTopic?: GuideTopic }) {
  const sv = locale === 'sv'
  const [query, setQuery] = useState(initialQuery), [topic, setTopic] = useState<GuideTopic>(initialTopic)
  const filtered = useMemo(() => filterGuides(guides, query, topic, locale), [guides, query, topic, locale])
  const featured = filtered.find(guide => guide.id === 'eaa-scope') || (query || topic !== 'all' ? undefined : guides.find(guide => guide.id === 'automated-scan-scope'))
  function update(nextQuery: string, nextTopic: GuideTopic) {
    setQuery(nextQuery); setTopic(nextTopic)
    const url = new URL(window.location.href)
    if (nextQuery.trim()) url.searchParams.set('q', nextQuery.trim()); else url.searchParams.delete('q')
    if (nextTopic !== 'all') url.searchParams.set('topic', nextTopic); else url.searchParams.delete('topic')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }
  return <div className="lg-guide-directory">
    <form role="search" className="lg-catalogue-search" onSubmit={event => event.preventDefault()}>
      <Label unstyled htmlFor="guide-query">{sv ? 'Sök bland guiderna' : 'Search guides'}<Input unstyled id="guide-query" name="q" type="search" placeholder={sv ? 'Till exempel: kontrast' : 'For example: contrast'} maxLength={100} value={query} onChange={event => update(event.target.value, topic)} /></Label>
    </form>
    <div className="lg-filter-chips" role="group" aria-label={sv ? 'Filtrera efter ämne' : 'Filter by topic'}>
      <Button variant="unstyled" type="button" aria-pressed={topic === 'all'} onClick={() => update(query, 'all')}>{sv ? 'Alla' : 'All'}</Button>
      {Object.entries(categories).map(([category, labels]) => <Button variant="unstyled" key={category} type="button" aria-pressed={topic === category} onClick={() => update(query, category as GuideTopic)}>{labels[locale]}</Button>)}
    </div>
    {featured && <Link className="lg-featured-guide" href={featured.path}>
      <div className="lg-featured-guide-symbol" aria-hidden="true"><span className="lg-highlight">{featured.id === 'eaa-scope' ? 'EAA' : 'Aa'}</span></div>
      <div><p className="lg-featured-guide-meta">{categories[featured.category][locale]} · {sv ? 'cirka' : 'about'} {featured.minutes} min</p><h2>{featured.title}</h2><p>{featured.description}</p></div>
    </Link>}
    <section aria-labelledby="guide-results-heading">
      <div className="lg-results-heading"><h2 id="guide-results-heading">{query || topic !== 'all' ? (sv ? 'Matchande guider' : 'Matching guides') : (sv ? 'Alla guider' : 'All guides')}</h2><p role="status">{filtered.length} {sv ? 'guider' : 'guides'}</p></div>
      {filtered.length ? <ul className="lg-guide-list">{filtered.map(guide => <li key={guide.id}><Link href={guide.path}><span className="lg-guide-topic">{categories[guide.category][locale]}</span><span className="lg-guide-title">{guide.title}</span><span className="lg-guide-time">{sv ? 'ca' : 'about'} {guide.minutes} min</span></Link></li>)}</ul> : <p className="lg-catalogue-empty">{sv ? 'Ingen guide matchar sökningen. Prova ett annat ord eller välj Alla.' : 'No guides match. Try another word or choose All.'}</p>}
    </section>
  </div>
}
