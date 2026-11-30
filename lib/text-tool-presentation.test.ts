import test from 'node:test'
import assert from 'node:assert/strict'
import { duplicateLineDetails, cleaningSummary, detectPlainTextFormat, durationLabel, longWordFrequency, qualityMessage } from './text-tool-presentation.ts'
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
 assert.ok(result.counts.spaces>0);assert.ok(result.counts.lineBreaks>0)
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
