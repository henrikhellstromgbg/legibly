import { pageCopy } from '@/lib/i18n/page-copy'
import { Card } from '@/components/ui/card'
import '@/components/ui/editorial.css'
import { uiCopy } from '@/lib/i18n/ui-copy'
import { socialMetadata } from '@/lib/social'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import Link from 'next/link'
import { headers } from 'next/headers'
import { localeForHeaders, publicDomainsReady, siteOrigin } from '@/lib/site'
export async function generateMetadata() {
  const lang = localeForHeaders(await headers()), sv = lang === 'sv'
  const title = uiCopy("pricing-page-pricing-and-plans-legibly", sv)
  const description = uiCopy("pricing-page-start-with-a-free-page-scan-see-which-paid-services-are-planned-and-what-is-availa", sv)
  return { title, description, ...socialMetadata(lang, title, description, '/pricing'), alternates: { canonical: `${siteOrigin(lang)}/pricing`, languages: Object.fromEntries(publicDomainsReady().map(l => [l, `${siteOrigin(l)}/pricing`])) } }
}
export default async function Pricing(){const lang=localeForHeaders(await headers()),sv=lang==='sv',heading=pageCopy[lang].pricing;const cards=uiCopy("pricing-page-content", sv);const faq=uiCopy("pricing-page-content-2", sv);return <main className="lg-container"><section className="lg-intro"><h1>{heading[0]} <mark className="lg-highlight">{heading[1]}</mark></h1><p>{uiCopy("pricing-page-a-useful-page-scan-immediately-paid-services-are-still-being-prepared", sv)}</p></section><section className="lg-section ui-section-flush" aria-label={uiCopy("pricing-page-plans", sv)}><div className="lg-price-grid">{cards.map((card,i)=><Card asChild key={card.title}><article key={card.title} className={`lg-card lg-price-card ${i===1?'lg-price-card-featured':''}`}><h2>{card.title}</h2><p className="lg-price">{card.price} <span>{card.unit}</span></p><ul>{card.items.map(item=><li key={item}>{item}</li>)}</ul>{card.href?<Link href={card.href} className="legibly-button legibly-button-secondary">{card.cta}</Link>:<p className="lg-planned-label">{uiCopy("pricing-page-no-payment-is-accepted", sv)}</p>}</article></Card>)}</div><section className="lg-faq"><h2>{uiCopy("pricing-page-questions", sv)}</h2><Accordion type="single" collapsible className="lg-faq-list">{faq.map(([q,a],index)=><AccordionItem key={q} value={String(index)}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent><p>{a}</p></AccordionContent></AccordionItem>)}</Accordion></section></section></main>}
