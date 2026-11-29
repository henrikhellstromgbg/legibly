import { publicSponsor, type SponsorPlacement } from '@/lib/public-sponsor'

/** Place after public editorial content, outside inputs, results and private reports. */
export default function PublicSponsorSlot({ pathname, placement, locale }: { pathname: string; placement: SponsorPlacement; locale: 'sv' | 'en' }) {
  const sponsor = publicSponsor(pathname, placement)
  if (!sponsor) return null
  const sv = locale === 'sv'
  return <aside aria-label={sv ? 'Sponsrat innehåll' : 'Sponsored content'} style={{ minHeight: 136, padding: 20, marginBlock: 32, border: '1px solid #bbb', borderRadius: 8 }}>
    <p style={{ fontSize: 14, marginBottom: 8 }}>{sv ? 'Annons · Sponsring' : 'Advertisement · Sponsorship'}</p>
    <p><a href={sponsor.url} rel="sponsored noopener noreferrer">{sponsor.name}</a></p>
    <p style={{ marginTop: 8 }}>{sponsor.text}</p>
  </aside>
}
