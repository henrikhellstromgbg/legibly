/** Presentation summaries derived from the existing engines. No scoring rules live here. */
import { cleanText, removeDuplicateLines, wordTokens, type CleanOptions, type QualitySuggestion } from './text.ts'
export function duplicateLineDetails(text: string, options: Parameters<typeof removeDuplicateLines>[1] = {}) {
 const output = removeDuplicateLines(text, options)
 const lines = text ? text.replace(/\r\n?/g, '\n').split('\n') : []
 const kept = text && (output || options.keepEmptyLines !== false) ? output.split('\n') : []
 const removed: { line: number; text: string; blank: boolean }[] = []
 let cursor = 0
 lines.forEach((line, index) => { if (cursor < kept.length && line === kept[cursor]) cursor++; else removed.push({line:index+1,text:line,blank:!line.trim()}) })
 return { output, inputLines: lines.length, outputLines: kept.length, removed, duplicates: removed.filter(line => !line.blank).length, blankLines: removed.filter(line => line.blank).length }
}
export function cleaningSummary(text: string, options: CleanOptions) {
 let current = cleanText(text)
 const counts = { duplicateSpaces: 0, tabs: 0, edgeSpaces: 0, lineBreaks: (text.match(/\r\n?|\u2028|\u2029/gu) ?? []).length, hardSpaces: 0, invisible: 0 }
 if (options.replaceNbsp) { counts.hardSpaces = (current.match(/[\u00a0\u202f]/gu) ?? []).length; current = cleanText(current, {replaceNbsp:true}) }
 if (options.removeZeroWidth) { counts.invisible = (current.match(/[\u200b\ufeff]/gu) ?? []).length; current = cleanText(current, {removeZeroWidth:true}) }
 if (options.collapseSpaces) { for (const run of current.match(/[ \t]+/g) ?? []) { if (run.includes('\t')) counts.tabs++; else if (run.length > 1) counts.duplicateSpaces++ } current = cleanText(current, {collapseSpaces:true}) }
 if (options.trimLineEdges) { counts.edgeSpaces += current.split('\n').reduce((sum, line) => sum + (line.trim() === line ? 0 : line.trim() ? Number(/^\s/u.test(line)) + Number(/\s$/u.test(line)) : 1), 0); current = cleanText(current, {trimLineEdges:true}) }
 if (options.joinWrappedLines) { counts.lineBreaks += current.split(/\n{2,}/).reduce((sum, paragraph) => sum + (paragraph.match(/\n/g) ?? []).length, 0); current = cleanText(current, {joinWrappedLines:true}) }
 if (options.maxBlankLines !== undefined) { counts.lineBreaks += (current.match(/\n{2,}/g) ?? []).reduce((sum, run) => sum + Math.max(0, run.length - options.maxBlankLines! - 1), 0); current = cleanText(current, {maxBlankLines:options.maxBlankLines}) }
 return { counts, total: Object.values(counts).reduce((sum, count) => sum + count, 0), output: current }
}
export function detectPlainTextFormat(text: string): 'html' | 'markdown' {
 return !text.trim() || /<\/?[a-z][\w:-]*(?:\s|\/?>)/iu.test(text) ? 'html' : 'markdown'
}
export function durationLabel(seconds: number, locale: 'sv' | 'en') {
 const total = Math.ceil(seconds), minutes = Math.floor(total / 60), rest = total % 60
 return `${locale === 'sv' ? 'cirka' : 'about'} ${minutes ? `${minutes} min${rest ? ` ${rest} s` : ''}` : `${rest} s`}`
}
export function longWordFrequency(words: readonly string[], locale = 'sv') {
 const counts = new Map<string, { word: string; count: number }>()
 for (const word of words) { const key=word.toLocaleLowerCase(locale); const current=counts.get(key); if(current)current.count++;else counts.set(key,{word,count:1}) }
 return [...counts.values()].sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word,locale)).slice(0,10)
}
export function qualityMessage(item: QualitySuggestion, locale: 'sv' | 'en'): string {
 const sv=locale==='sv', count=Number(item.explanation[locale].match(/\d+/u)?.[0] ?? 0)
 switch(item.kind) {
  case 'duplicate-word': return sv?'Samma ord två gånger.':'The same word appears twice.'
  case 'long-sentence': return sv?`Lång mening, ${wordTokens(item.excerpt, locale).length} ord. Dela gärna upp den.`:`Long sentence, ${wordTokens(item.excerpt, locale).length} words. Try splitting it.`
  case 'long-paragraph': return sv?`Långt stycke, ${count} ord. Dela när ämnet skiftar.`:`Long paragraph, ${count} words. Split it when the topic changes.`
  case 'spacing': return sv?'Extra mellanslag eller tabbar.':'Extra spaces or tabs.'
  case 'punctuation-spacing': return sv?'Ett mellanslag kan saknas efter tecknet.':'A space may be missing after the punctuation.'
  case 'possible-passive': return sv?'Möjlig passiv form. Skriv gärna vem som gör vad.':'Possible passive voice. Try naming who does what.'
  case 'style': return sv?'Finns det ett tydligare eller kortare uttryck?':'Could a clearer or shorter phrase work?'
  case 'repeated-phrase': case 'repeated-word': return sv?`Uttrycket förekommer ${count} gånger.`:`This wording appears ${count} times.`
  default: return item.explanation[locale]
 }
}

export function countedLabel(count: number, locale: 'sv' | 'en', one: string, other: string): string {
 const label = new Intl.PluralRules(locale).select(count) === 'one' ? one : other
 return `${new Intl.NumberFormat(locale).format(count)} ${label}`
}
export function textLineCount(text: string): number {
 return text ? text.split(/\r\n|[\r\n\u2028\u2029]/u).length : 0
}
export function changedLineCount(before: string, after: string): number {
 const a = before ? before.split(/\r\n|[\r\n\u2028\u2029]/u) : [], b = after ? after.split(/\r\n|[\r\n\u2028\u2029]/u) : []
 return Array.from({length:Math.max(a.length,b.length)}, (_,index) => a[index] !== b[index]).filter(Boolean).length
}
export function cleanerSummaryLabel(summary: ReturnType<typeof cleaningSummary>, locale: 'sv' | 'en'): string {
 const sv=locale==='sv'
 const labels: [keyof typeof summary.counts,string,string][] = sv
  ? [['duplicateSpaces','dubbelt mellanslag','dubbla mellanslag'],['tabs','tabbgrupp','tabbgrupper'],['edgeSpaces','mellanslag i en radkant','mellanslag i radkanter'],['lineBreaks','radbrytning','radbrytningar'],['hardSpaces','hårt mellanslag','hårda mellanslag'],['invisible','osynligt tecken','osynliga tecken']]
  : [['duplicateSpaces','repeated space group','repeated space groups'],['tabs','tab group','tab groups'],['edgeSpaces','space at a line edge','spaces at line edges'],['lineBreaks','line break','line breaks'],['hardSpaces','non-breaking space','non-breaking spaces'],['invisible','invisible character','invisible characters']]
 const parts=labels.filter(([key])=>summary.counts[key]>0).map(([key,one,other])=>countedLabel(summary.counts[key],locale,one,other))
 const total=countedLabel(summary.total,locale,sv?'ändring':'change',sv?'ändringar':'changes')
 return parts.length ? `${total}: ${new Intl.ListFormat(locale,{style:'long',type:'conjunction'}).format(parts)}.` : `${total}.`
}
