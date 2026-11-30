import test from 'node:test'
import assert from 'node:assert/strict'
import { duplicateLineDetails, cleaningSummary, detectPlainTextFormat, durationLabel, longWordFrequency, qualityMessage, countedLabel, textLineCount, changedLineCount, cleanerSummaryLabel } from './text-tool-presentation.ts'
import { cleanText, removeDuplicateLines, textQuality } from './text.ts'
test('duplicate details preserve actual engine output and original row numbers under case/space/empty options', () => {
 const input='anna@example.com\nkim@example.com\nAnna@example.com\nsam@example.com \n\nkim@example.com\nlo@example.com\nsam@example.com'
 const options={caseSensitive:false,trim:true,keepEmptyLines:false,locale:'sv'}
 const result=duplicateLineDetails(input,options)
 assert.equal(result.output,removeDuplicateLines(input,options))
 assert.deepEqual([result.inputLines,result.outputLines,result.duplicates,result.blankLines],[8,4,3,1])
 assert.deepEqual(result.removed.map(row=>row.line),[3,5,6,8])
 assert.equal(result.output,'anna@example.com\nkim@example.com\nsam@example.com \nlo@example.com')
 for(const text of ['', '\n', '\n\n', '  ', 'a\r\na\r\n', 'I\nı\nİ\ni'])for(const keepEmptyLines of[true,false]) {
  const value=duplicateLineDetails(text,{caseSensitive:false,keepEmptyLines,locale:'tr'})
  assert.equal(value.output,removeDuplicateLines(text,{caseSensitive:false,keepEmptyLines,locale:'tr'}))
  assert.equal(value.inputLines,value.outputLines+value.removed.length)
 }
})
test('cleaner summary follows engine order and preserves intentional joiners', () => {
 const input='  A  text\u00a0with\u200bspace.  \r\nwrapped\r\n\r\n\r\nNext 👩‍💻.'
 const options={replaceNbsp:true,removeZeroWidth:true,collapseSpaces:true,trimLineEdges:true,joinWrappedLines:true,maxBlankLines:1}
 const result=cleaningSummary(input,options)
 assert.equal(result.output,cleanText(input,options))
 assert.equal(result.counts.hardSpaces,1);assert.equal(result.counts.invisible,1)
 assert.ok(result.counts.duplicateSpaces>0);assert.ok(result.counts.lineBreaks>0)
 assert.ok(result.output.includes('👩‍💻'))
 assert.equal(cleaningSummary('A clean text.',{}).total,0)
})
test('format, time and long-word summaries are bounded presentation only', () => {
 assert.equal(detectPlainTextFormat('<p>Text</p>'),'html')
 assert.equal(detectPlainTextFormat('# Text\n\n[link](/path)'),'markdown')
 assert.equal(durationLabel(110,'sv'),'cirka 1 min 50 s')
 assert.equal(durationLabel(59.1,'en'),'about 1 min')
 assert.deepEqual(longWordFrequency(['Information','information','berättelse']),[{word:'Information',count:2},{word:'berättelse',count:1}])
})
test('short style copy keeps original findings and never invents a rule', () => {
 const findings=textQuality('Vi vill att att texten ska läsas  med omsorg.','sv')
 for(const item of findings) assert.ok(qualityMessage(item,'sv'))
 assert.ok(findings.some(item=>qualityMessage(item,'sv')==='Samma ord två gånger.'))
})


test('cleaner distinguishes repeated space groups from edge trimming and formats singular/plural names', () => {
 const result=cleaningSummary(' A  B ',{collapseSpaces:true,trimLineEdges:true})
 assert.equal(result.output,'A B')
 assert.equal(result.counts.duplicateSpaces,1)
 assert.equal(result.counts.edgeSpaces,2)
 assert.equal(result.total,3)
 assert.equal(cleaningSummary('A B C',{collapseSpaces:true}).counts.duplicateSpaces,0)
 assert.equal(cleanerSummaryLabel(cleaningSummary('A  B',{collapseSpaces:true}),'sv'),'1 ändring: 1 dubbelt mellanslag.')
 assert.equal(cleanerSummaryLabel(cleaningSummary('A  B  C',{collapseSpaces:true}),'sv'),'2 ändringar: 2 dubbla mellanslag.')
 assert.equal(cleanerSummaryLabel(cleaningSummary('A\u00a0B',{replaceNbsp:true}),'sv'),'1 ändring: 1 hårt mellanslag.')
 assert.equal(cleanerSummaryLabel(cleaningSummary('A\u200bB',{removeZeroWidth:true}),'en'),'1 change: 1 invisible character.')
 assert.equal(cleanerSummaryLabel(cleaningSummary('A B',{}),'sv'),'0 ändringar.')
 assert.equal(countedLabel(1,'sv','rad','rader'),'1 rad')
 assert.equal(countedLabel(0,'en','line','lines'),'0 lines')
 assert.equal(countedLabel(2,'sv','tom rad','tomma rader'),'2 tomma rader')
})
test('line summaries count actual lines and changes without treating an empty field as a line', () => {
 assert.equal(textLineCount(''),0)
 assert.equal(textLineCount('First\r\nSecond\n'),3)
 assert.equal(textLineCount('First\u2028Second'),2)
 assert.equal(changedLineCount('First\nSECOND','First\nSecond'),1)
 assert.equal(changedLineCount('First\nSecond','First\nSecond'),0)
})
