import {headers} from 'next/headers'
import ContrastTool from '@/components/ContrastTool'
import {siteLanguage,siteOrigin} from '@/lib/site'
export async function generateMetadata(){
 const lang=siteLanguage((await headers()).get('host')||'')
 return{title:lang==='sv'?'Kontrastkontroll – Legibly':'Contrast checker – Legibly',alternates:{canonical:`${siteOrigin(lang)}/tools/contrast`,languages:{sv:'https://legibly.se/tools/contrast',en:'https://legibly.eu/tools/contrast'}}}
}
export default async function Page(){return <ContrastTool lang={siteLanguage((await headers()).get('host')||'')}/>}
