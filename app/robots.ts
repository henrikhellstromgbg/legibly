import type{MetadataRoute}from'next'
import{headers}from'next/headers'
import{indexableHost,localeForHeaders,siteOrigin}from'@/lib/site'
export default async function robots():Promise<MetadataRoute.Robots>{
 const h=await headers()
 if(!indexableHost(h.get('host')||''))return{rules:{userAgent:'*',disallow:'/'}}
 return{rules:{userAgent:'*',allow:'/',disallow:['/api/','/dashboard','/results','/report/','/share/','/verify-email']},sitemap:`${siteOrigin(localeForHeaders(h))}/sitemap.xml`}
}
