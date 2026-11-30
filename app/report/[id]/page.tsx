import { headers } from 'next/headers'
import ScanJourney from '@/components/ScanJourney'
import { localeForHeaders } from '@/lib/site'

export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Legibly report',
  robots: { index: false, follow: false },
  alternates: { canonical: null, languages: {} },
  referrer: 'no-referrer',
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const lang = localeForHeaders(await headers())
  return <ScanJourney jobId={id} lang={lang} />
}
