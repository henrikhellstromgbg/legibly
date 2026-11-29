import { notFound } from 'next/navigation'
import ReportView from '@/components/ReportView'
import { getStore } from '@/lib/store'
export const runtime='nodejs'
export const dynamic='force-dynamic'
export const metadata={title:'Legibly – shared report',robots:{index:false,follow:false},alternates:{canonical:null,languages:{}},referrer:'no-referrer'}
export default async function Share({params}:{params:Promise<{token:string}>}){
 const {token}=await params
 const saved=await getStore().readShare(token)
 if(!saved)notFound()
 return <main className="legibly-content legibly-stack"><h1>Delad rapport / Shared report</h1><p>Den som har länken kan läsa denna rapport fram till länkens utgång. Anyone with this link can read the report until it expires.</p><ReportView report={saved.report} lang="sv"/></main>
}
