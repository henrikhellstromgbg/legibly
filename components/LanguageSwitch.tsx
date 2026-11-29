import {headers} from 'next/headers'
import {publicDomainsReady,siteOrigin} from '@/lib/site'
import {requestHost,type Locale} from '@/lib/hosts'
export default async function LanguageSwitch({lang,path='/'}:{lang:Locale;path?:string}){
 const host=requestHost((await headers()).get('host')||'localhost'),other=lang==='sv'?'en':'sv'
 if(host?.kind==='public'&&!publicDomainsReady().includes(other))return null
 const href=host?.kind==='public'?`${siteOrigin(other)}${path}`:`${path}?lang=${other}`
 return<a href={href} hrefLang={other} lang={other}>{other==='sv'?'Svenska':'English'}</a>
}
