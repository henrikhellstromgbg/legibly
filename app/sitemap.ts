import{headers}from'next/headers'
import{indexableHost,localeForHeaders,publicDomainsReady}from'@/lib/site'
import{buildSitemap}from'@/lib/sitemap'
export default async function sitemap(){const h=await headers();return indexableHost(h.get('host')||'')?buildSitemap(localeForHeaders(h),publicDomainsReady()):[]}
