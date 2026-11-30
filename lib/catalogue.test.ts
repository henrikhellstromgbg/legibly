import test from'node:test'
import {existsSync} from 'node:fs'
import assert from'node:assert/strict'
import{TOOLS,availableTools,toolPath}from'./tool-registry.ts'
import{ARTICLES}from'../content/articles.ts'
import{publishedArticles}from'./articles.ts'
import{buildSitemap}from'./sitemap.ts'
test('all32distinctfunctionaltools havebilinguallabels andexplicitdependencies',()=>{
 assert.equal(TOOLS.length,32);assert.equal(new Set(TOOLS.map(t=>t.slug)).size,32)
 for(const tool of TOOLS){assert.ok(tool.ready);assert.equal(tool.testStatus,'verified');for(const lang of['sv','en']as const){assert.ok(tool.title[lang]);assert.ok(tool.description[lang])}}
})
test('articleandtoolintentlinksresolve andeverytopic hasverifiedtranslations',()=>{
 for(const locale of['sv','en']as const){assert.equal(publishedArticles(locale).length,14);for(const article of publishedArticles(locale)){assert.ok(article.sources.length);for(const slug of article.relatedTools)assert.ok(TOOLS.some(t=>t.slug===slug));for(const id of article.relatedArticles)assert.ok(ARTICLES.some(a=>a.id===id&&a.locale===locale));assert.ok(ARTICLES.some(a=>a.translationId===article.translationId&&a.locale!==locale))}}
})
test('domainappropriatesitemaps onlycontainpubliccanonicalpages andpublishedarticles',()=>{
 for(const locale of['sv','en']as const){const entries=buildSitemap(locale,['sv','en']);const origin=locale==='sv'?'https://legibly.se':'https://legibly.eu';assert.equal(entries.length,5+availableTools().filter(tool=>tool.slug!=='accessibility-scan').length+14);for(const entry of entries){assert.ok(entry.url.startsWith(origin));assert.ok(!entry.url.includes('?'));assert.ok(!/\/(api|share|report|results|dashboard)\b/.test(entry.url))}assert.ok(entries.some(e=>e.url.includes(locale==='sv'?'/guider/':'/guides/')));assert.ok(entries.some(e=>e.url===`${origin}/privacy`));assert.ok(!entries.some(e=>e.url.endsWith('/exempel/demosida')))}
})

test('scanner links use the homepage and its alternative tool route is excluded from the canonical sitemap',()=>{
 assert.equal(toolPath('accessibility-scan'),'/')
 assert.equal(toolPath('heading-outline'),'/tools/heading-outline')
 for(const locale of ['sv','en'] as const) assert.ok(buildSitemap(locale,['sv','en']).every(entry=>!entry.url.endsWith('/tools/accessibility-scan')))
})


test('every registered tool has a real decorative icon file', () => {
 for (const tool of TOOLS) {
  assert.ok(tool.icon, `${tool.slug} needs an icon`)
  assert.match(tool.icon!, /^[a-z0-9-]+\.svg$/)
  assert.ok(existsSync(new URL(`../public/tool-icons/${tool.icon}`, import.meta.url)), `${tool.slug}: missing icon file`)
 }
})
