import { sharedText } from '@/lib/i18n/shared-text'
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
 return <main className="legibly-content legibly-stack"><h1>{sharedText["share-token-page-delad-rapport-shared-report"]}</h1><p>{sharedText["share-token-page-den-som-har-l-nken-kan-l-sa-denna-rapport-fram-till-l-nkens-utg-ng-a"]}</p><ReportView report={saved.report} lang="sv"/></main>
}
