import type{MetadataRoute}from'next'
import{availableTools}from'./tool-registry.ts'
import{publishedArticles,articlePath,articleIndexPath,articleLanguages}from'./articles.ts'
import{siteOrigin}from'./site.ts'
import type{Locale}from'./hosts.ts'
export function buildSitemap(locale:Locale,ready:Locale[]):MetadataRoute.Sitemap{
 const origin=siteOrigin(locale)
 const alternatives=(path:string)=>({languages:Object.fromEntries(ready.map(lang=>[lang,`${siteOrigin(lang)}${path}`]))})
 return[
  {url:origin,alternates:alternatives('/')},
  {url:`${origin}/tools`,alternates:alternatives('/tools')},
  {url:`${origin}/privacy`,alternates:alternatives('/privacy')},
  {url:`${origin}/pricing`,alternates:alternatives('/pricing')},
  {url:`${origin}${articleIndexPath(locale)}`,alternates:{languages:Object.fromEntries(ready.map(lang=>[lang,`${siteOrigin(lang)}${articleIndexPath(lang)}`]))}},
  ...availableTools().filter(tool=>tool.slug!=='accessibility-scan').map(tool=>({url:`${origin}/tools/${tool.slug}`,alternates:alternatives(`/tools/${tool.slug}`)})),
  ...publishedArticles(locale).map(article=>({url:`${origin}${articlePath(article)}`,lastModified:article.updatedAt||article.publishedAt!,alternates:{languages:articleLanguages(article,ready)}})),
 ]
}
