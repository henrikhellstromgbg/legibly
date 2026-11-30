import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeText, wordTokens, sentenceTokens, lix, englishReadability, readabilityFromCounts, estimateSyllables, readingTime, phraseFrequency, textQuality, convertCase, cleanText, inspectInvisibles, removeDuplicateLines, sortLines, extractPlainText, checkText, TEXT_LIMIT, getDefaultStopwords } from './text.ts'

test('empty, whitespace and punctuation do not invent words or readability scores', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(analyzeText('')).filter(([, value]) => typeof value === 'number')), { words: 0, uniqueWords: 0, sentences: 0, paragraphs: 0, lines: 0, characters: 0, charactersWithoutWhitespace: 0, codePoints: 0, utf8Bytes: 0 })
  assert.equal(analyzeText('   \n\t').words, 0)
  assert.equal(analyzeText('... !?').sentences, 0)
  assert.equal(lix('').score, null)
  assert.equal(englishReadability('!').flesch, null)
  assert.equal(readingTime(''), 0)
})
test('Swedish letters, NFC equivalence, numbers, hyphens and emoji have explicit word rules', () => {
  const result = analyzeText('Åmål åmål ÅMÅL. e-mail 123 👩‍💻!', 'sv')
  assert.equal(result.words, 6)
  assert.equal(result.uniqueWords, 4)
  assert.deepEqual(wordTokens('e-mail 123 👩‍💻').map(word => word.text), ['e','mail','123'])
  assert.equal(analyzeText('informationssäkerhet').words, 1)
})
test('graphemes are distinct from code points and bytes; whitespace includes line breaks', () => {
  const result = analyzeText('e\u0301 👩‍💻\n')
  assert.equal(result.characters, 4)
  assert.equal(result.charactersWithoutWhitespace, 2)
  assert.equal(result.codePoints, 7)
  assert.equal(result.utf8Bytes, 16)
  assert.equal(analyzeText('\r\n').characters, 1)
})
test('lines and blank-line paragraphs handle CRLF without treating one newline as a blank line', () => {
  assert.equal(analyzeText('a\r\nb\n').lines, 3)
  assert.equal(analyzeText('a\r\nb\n').paragraphs, 1)
  assert.equal(analyzeText('a\r\n\r\nb').paragraphs, 2)
  assert.equal(analyzeText('a\n  \n\nb\n\nc').paragraphs, 3)
  assert.equal(analyzeText('a\u2029b').paragraphs, 2)
})
test('sentence segmentation measures the longest meaningful sentence without requiring a final full stop', () => {
  const result = analyzeText('Hej världen. Vi läser tillsammans.')
  assert.equal(result.sentences, 2)
  assert.deepEqual(result.longestSentence, { text: 'Vi läser tillsammans.', words: 3 })
  assert.equal(sentenceTokens('A fragment without punctuation', 'en').length, 1)
})
test('LIX exact worked example counts more than six letters, not six or punctuation', () => {
  const result = lix('Hej världen. Vi läser tillsammans.')
  assert.deepEqual(result, { score: 42.5, words: 5, sentences: 2, longWords: 2, longWordList: ['världen','tillsammans'] })
  assert.equal(lix('abcdef abcdefg 123456789!').longWords, 1)
  assert.equal(lix('a\u030abäcdef').longWords, 1)
})
test('Flesch and FK coefficients match authoritative count-based reference calculations without clamping', () => {
  const result = readabilityFromCounts(100, 5, 150)
  assert.ok(Math.abs(result.flesch! - 59.635) < 1e-10)
  assert.ok(Math.abs(result.grade! - 9.91) < 1e-10)
  assert.deepEqual(readabilityFromCounts(0, 0, 0), { flesch: null, grade: null })
  assert.throws(() => readabilityFromCounts(-1, 1, 2), RangeError)
  assert.throws(() => readabilityFromCounts(1, Infinity, 1), RangeError)
  const simple = englishReadability('The cat sat on the mat.')
  assert.equal(simple.syllables, 6)
  assert.ok(Math.abs(simple.flesch! - 116.145) < 1e-10)
  assert.ok(simple.grade! < 0)
})
test('English syllable estimates document common exceptions and never claim a pronunciation dictionary', () => {
  for (const [word, expected] of [['beautiful',3],['people',2],['queue',1],['table',2],['created',3],['cat',1],['running',2],['123',1]] as const) assert.equal(estimateSyllables(word),expected,word)
})
test('reading and speaking time use selected pace with finite bounds', () => {
  assert.equal(readingTime('one two three four',120,'en'), 4/120)
  assert.equal(readingTime('ett två',40,'sv'), 0.05)
  for (const pace of [0,NaN,Infinity,39,1001]) assert.throws(() => readingTime('text',pace),RangeError)
})
test('phrase frequency preserves adjacency, filters stopword windows and reports a descriptive share', () => {
  const rows=phraseFrequency('Red blue red blue red', {locale:'en',size:2})
  assert.equal(rows.find(row=>row.phrase==='red blue')?.count,2)
  assert.equal(rows.find(row=>row.phrase==='red blue')?.share,0.5)
  assert.deepEqual(phraseFrequency('red and blue',{locale:'en',size:2,stopwords:['and']}),[])
  assert.deepEqual(phraseFrequency('Åmål åmål',{locale:'sv',stopwords:['ÅMÅL']}),[])
  assert.throws(()=>phraseFrequency('text',{size:0}),RangeError)
})
test('quality findings are evidence-bearing suggestions for repetitions, lengths and language-specific style', () => {
  const input='The the thing is repeated. It was created in order to help. '+('word '.repeat(35))+'.\n\n'+('paragraph '.repeat(101))
  const result=textQuality(input,'en')
  for(const kind of ['duplicate-word','possible-passive','style','long-sentence','long-paragraph','repeated-word']) assert.ok(result.some(item=>item.kind===kind),kind)
  assert.ok(result.every(item=>item.excerpt && item.explanation.en && item.explanation.sv))
  assert.ok(result.length<=60)
  assert.ok(!textQuality('Detta skrevs i syfte att hjälpa.','en').some(item=>item.kind==='style'))
  assert.ok(textQuality('Detta skrivs i syfte att hjälpa.','sv').some(item=>item.kind==='style'))
})
test('quality punctuation heuristics do not flag decimal digits as missing spaces', () => {
  assert.equal(textQuality('3,14 och 3.14','sv').filter(item=>item.kind==='punctuation-spacing').length,0)
  assert.ok(textQuality('Hej,världen','sv').some(item=>item.kind==='punctuation-spacing'))
})
test('case conversion previews locale transformations and optionally preserves acronyms', () => {
  assert.equal(convertCase('Hej API. NÄSTA text!','sentence','sv'), 'Hej api. Nästa text!')
  assert.equal(convertCase('Hej API. NÄSTA text!','sentence','sv',false), 'Hej api. Nästa text!')
  assert.equal(convertCase('hej världen','upper','sv'),'HEJ VÄRLDEN')
  assert.equal(convertCase('THE API GUIDE','title','en',false),'The Api Guide')
  assert.equal(convertCase('Hello WORLD','lower','en'),'hello world')
})
test('text cleaning is configurable, preserves paragraph boundaries and does not remove meaningful joiners by default', () => {
  const input='  A  text\u00a0with\u200bspace.  \r\nwrapped\r\n\r\n\r\nNext 👩‍💻.'
  const result=cleanText(input,{collapseSpaces:true,trimLineEdges:true,replaceNbsp:true,removeZeroWidth:true,maxBlankLines:1,joinWrappedLines:true})
  assert.equal(result,'A text withspace. wrapped\n\nNext 👩‍💻.')
  assert.equal(cleanText('a\u200bb\u200dc'),'a\u200bb\u200dc')
  assert.equal(cleanText('a\n\n\nb',{maxBlankLines:0}),'a\nb')
  assert.throws(()=>cleanText('x',{maxBlankLines:NaN}),RangeError)
})
test('invisible-character inspection is bounded, descriptive and counts code point positions', () => {
  const result=inspectInvisibles('🙂\u200b\u202e')
  assert.equal(result[0].index,1)
  assert.equal(result[0].codePoint,'U+200B')
  assert.equal(result[1].codePoint,'U+202E')
  assert.equal(inspectInvisibles('\u200b'.repeat(1000)).length,200)
})
test('duplicate-line options keep first original and preserve or remove blank lines explicitly', () => {
  const input=' Alpha \nalpha\n\nBeta\n\n Alpha '
  assert.equal(removeDuplicateLines(input), ' Alpha \nalpha\n\nBeta\n')
  assert.equal(removeDuplicateLines(input,{caseSensitive:false,trim:true,keepEmptyLines:false}), ' Alpha \nBeta')
})
test('line sorting applies Swedish order, numeric comparison and specified blank-line placement', () => {
  assert.equal(sortLines('Ö\nZ\nÅ\nÄ',{locale:'sv'}),'Z\nÅ\nÄ\nÖ')
  assert.equal(sortLines('line10\n\nline2\n',{locale:'en'}),'line2\n\nline10\n')
  assert.equal(sortLines('b\n\na',{empty:'remove'}),'a\nb')
  assert.equal(sortLines('b\n\na',{empty:'first'}),'\na\nb')
  assert.equal(sortLines('b\n\na',{empty:'last',descending:true}),'b\na\n')
})
test('HTML extraction never executes/fetches markup and preserves useful text, image alternatives and blocks', () => {
  const input='<h1>Title</h1><p>Hello &amp; goodbye</p><script>fetch("https://evil.example")</script><style>body{display:none}</style><iframe src="https://evil.example">bad</iframe><p data-x=">">Next <img src=x alt="useful image" onerror="alert(1)">.</p>'
  const result=extractPlainText(input)
  assert.equal(result,'Title\n\nHello & goodbye\n\nNext useful image.')
  assert.ok(!/fetch|alert|evil|onerror/.test(result))
  assert.equal(extractPlainText('2 < 3 &lt;script&gt;literal&lt;/script&gt;'),'2 < 3 <script>literal</script>')
  assert.equal(extractPlainText('&#x1F642; &#0; &unknown;'),'🙂 � &unknown;')
})
test('HTML extraction handles malformed/unfinished scripts without rendering them', () => {
  assert.equal(extractPlainText('<p>safe</p><script>unfinished'), 'safe')
  assert.equal(extractPlainText('<p title="unterminated>hidden'), '')
  assert.equal(extractPlainText('<!-- secret --><p>visible</p>'),'visible')
})
test('Markdown extraction handles common structure without treating it as a complete renderer', () => {
  const input='# Heading\n\nA **bold** and *plain* [link](https://example.com).\n\n```js\nconst x = 1;\n```\n\n![Description](https://example.com/image.png)'
  const result=extractPlainText(input,'markdown')
  assert.ok(result.startsWith('Heading\n\nA bold and plain link.'))
  assert.ok(result.includes('const x = 1;'))
  assert.ok(result.includes('Description'))
  assert.ok(!result.includes('https://'))
})
test('all engines reject oversized input rather than truncate private text', () => {
  const input='x'.repeat(TEXT_LIMIT+1)
  for(const fn of [analyzeText,lix,englishReadability,textQuality,phraseFrequency,cleanText,inspectInvisibles,removeDuplicateLines,sortLines,extractPlainText]) assert.throws(()=>fn(input),RangeError)
  assert.doesNotThrow(()=>checkText('x'.repeat(TEXT_LIMIT)))
})

test('cleaner preserves Unicode paragraph separators and keeps single line separators distinct', () => {
  const input = 'first\u2029second\u2028wrapped'
  assert.equal(analyzeText(input).paragraphs, 2)
  const cleaned = cleanText(input)
  assert.equal(cleaned, 'first\n\nsecond\nwrapped')
  assert.equal(analyzeText(cleaned).paragraphs, 2)
  assert.equal(cleanText(input, { joinWrappedLines: true }), 'first\n\nsecond wrapped')
  assert.equal(analyzeText(cleanText(input, { collapseSpaces: true, maxBlankLines: 1 })).paragraphs, 2)
})

test('large decomposed Unicode quality input stays bounded and has consistent NFC offsets', () => {
  const input = 'a\u0308 '.repeat(16_000)
  assert.equal(input.length, 48_000)
  const results = textQuality(input, 'sv')
  const duplicates = results.filter(item => item.kind === 'duplicate-word')
  assert.equal(duplicates.length, 10)
  assert.equal(duplicates[0].excerpt, 'ä ä')
  assert.equal(duplicates[0].index, 0)
  assert.equal(duplicates[1].index, 2)
  assert.ok(results.length <= 60)
  const positioned = textQuality('e\u0301. text text', 'en').find(item => item.kind === 'duplicate-word')!
  assert.equal(positioned.index, 3)
  assert.equal('e\u0301. text text'.normalize('NFC').slice(positioned.index, positioned.index + positioned.excerpt.length), positioned.excerpt)
})

test('quality paragraph locations account for Unicode and variable blank-line separators', () => {
  const paragraph = 'word '.repeat(101).trim()
  const prefix = 'e\u0301.\r\n\r\n\r\n'
  const result = textQuality(prefix + paragraph + '\u2029short', 'en').find(item => item.kind === 'long-paragraph')!
  assert.equal(result.index, prefix.normalize('NFC').length)
  assert.equal(result.excerpt, paragraph.slice(0, 160))
})

test('repetition locations use token boundaries instead of substrings or assumed whitespace', () => {
  const word = textQuality('photocopy copy copy copy copy', 'en').find(item => item.kind === 'repeated-word' && item.excerpt === 'copy')!
  assert.equal(word.index, 10)
  const phrase = textQuality('small  example small\texample small\nexample', 'en').find(item => item.kind === 'repeated-phrase' && item.excerpt === 'small example')!
  assert.equal(phrase.index, 0)
})

test('local counting and timing work on Arabic, Hindi, Chinese, Japanese and Thai text', () => {
  assert.equal(analyzeText('مرحبا بالعالم.', 'ar').words, 2)
  assert.equal(analyzeText('مرحبا بالعالم.', 'ar').sentences, 1)
  assert.equal(readingTime('مرحبا بالعالم.', 120, 'ar'), 2 / 120)
  assert.equal(analyzeText('यह एक वाक्य है।', 'hi').words, 4)
  assert.equal(analyzeText('कि', 'hi').characters, 1)
  assert.equal(analyzeText('你好世界。', 'zh').words, 2)
  assert.equal(analyzeText('猫がいます。', 'ja').sentences, 1)
  assert.ok(analyzeText('สวัสดีโลก', 'th').words > 0)
  assert.equal(analyzeText('مرحبا مرحبا', 'ar').uniqueWords, 1)
})

test('case, duplicate-line and sort operations use the requested language rules', () => {
  assert.equal(convertCase('I İ', 'lower', 'tr'), 'ı i')
  assert.equal(convertCase('istanbul', 'upper', 'tr'), 'İSTANBUL')
  assert.equal(removeDuplicateLines('I\nı\nİ\ni', { locale: 'tr', caseSensitive: false }), 'I\nİ')
  assert.equal(sortLines('z\na\nä', { locale: 'de' }), 'a\nä\nz')
  assert.equal(sortLines('z\na\nä', { locale: 'sv' }), 'a\nz\nä')
  assert.equal(convertCase('مرحبا', 'upper', 'ar'), 'مرحبا')
  assert.equal(analyzeText('Hello hello.', ' EN-us ').uniqueWords, 1)
})

test('frequency and safe text transforms preserve non-Latin content', () => {
  assert.deepEqual(phraseFrequency('مرحبا مرحبا عالم', { locale: 'ar' }).map(item => [item.phrase, item.count]), [['مرحبا', 2], ['عالم', 1]])
  assert.equal(cleanText('مرحبا\u200f  بالعالم', { collapseSpaces: true }), 'مرحبا\u200f بالعالم')
  assert.equal(extractPlainText('<p>مرحبا بالعالم.</p>'), 'مرحبا بالعالم.')
  for (const operation of [() => analyzeText('', 'en_US'), () => phraseFrequency('', { locale: 'en_US' }), () => convertCase('', 'lower', 'en_US'), () => removeDuplicateLines('', { locale: 'en_US' }), () => sortLines('', { locale: 'en_US' })]) assert.throws(operation, RangeError)
})

test('unsupported content languages do not receive Swedish or English style heuristics', () => {
  assert.throws(() => textQuality('This is written in order to help.', 'fr'), /only for Swedish and English/)
  assert.throws(() => textQuality('Detta skrivs i syfte att hjälpa.', 'qaa'), /only for Swedish and English/)
  assert.ok(textQuality('This is written in order to help.', 'en-GB').some(item => item.kind === 'style'))
  assert.ok(textQuality('Detta skrivs i syfte att hjälpa.', 'sv-FI').some(item => item.kind === 'style'))
})


test('language-specific stopwords are optional, region-aware and returned as independent arrays', () => {
  assert.deepEqual(getDefaultStopwords('de'), [])
  assert.deepEqual(getDefaultStopwords('qaa'), [])
  assert.ok(getDefaultStopwords('en-GB').includes('the'))
  assert.ok(getDefaultStopwords('sv-FI').includes('och'))
  const copy = getDefaultStopwords('en'); copy.push('private custom word')
  assert.equal(getDefaultStopwords('en').includes('private custom word'), false)
})

test('valid unlisted language identifiers retain generic Unicode operations instead of being rejected', () => {
  assert.equal(analyzeText('Hello world.', 'qaa-Latn').words, 2)
  assert.equal(sortLines('10\n2\n1', { locale: 'qaa-Latn' }), '1\n2\n10')
  assert.equal(convertCase('Mixed text', 'upper', 'qaa-Latn'), 'MIXED TEXT')
  assert.equal(phraseFrequency('Hello hello.', { locale: ' EN-us ' })[0].count, 2)
})


test('sentence case lowers uppercase paragraphs while retaining common acronyms and mixed-case acronyms', () => {
  assert.equal(convertCase('VIKTIGT: VÅR KUNDTJÄNST HAR STÄNGT. SKICKA SMS INOM EU.', 'sentence', 'sv'), 'Viktigt: vår kundtjänst har stängt. Skicka SMS inom EU.')
  assert.equal(convertCase('Kontakta NASA via SMS inom EU.', 'sentence', 'sv'), 'Kontakta NASA via SMS inom EU.')
  assert.equal(convertCase('PLEASE READ THE PDF. CONTACT OUR TEAM.', 'sentence', 'en'), 'Please read the PDF. Contact our team.')
  assert.equal(convertCase('SKICKA SMS INOM EU.', 'sentence', 'sv', false), 'Skicka sms inom eu.')
  assert.equal(convertCase('VIKTIG INFORMATION.\n\nKontakta NASA via SMS.', 'sentence', 'sv'), 'Viktig information.\n\nKontakta NASA via SMS.')
})


test('plain-text extraction preserves list markers and optionally keeps inert link addresses', () => {
 const input='<ul><li>First</li><li>Second</li></ul><p>Read <a href="/contact?x=1&amp;y=2">contact</a>.</p>'
 assert.equal(extractPlainText(input),'- First\n- Second\n\nRead contact.')
 assert.equal(extractPlainText(input,'html',{keepLinkAddresses:true}),'- First\n- Second\n\nRead contact (/contact?x=1&y=2).')
 assert.equal(extractPlainText('[Read more](/contact)','markdown',{keepLinkAddresses:true}),'Read more (/contact)')
 assert.equal(extractPlainText('1. First\n2. Second','markdown'),'- First\n- Second')
 assert.equal(extractPlainText('<a href="javascript:alert(1)">text</a>','html',{keepLinkAddresses:true}),'text (javascript:alert(1))')
 assert.equal(extractPlainText('<script>fetch("https://example.com")</script><p>Safe.</p>','html',{keepLinkAddresses:true}),'Safe.')
})


test('sentence case capitalises the first word of each non-empty line while preserving empty lines and acronyms', () => {
 const sample='Så Här Returnerar Du En Vara\nKontakta Oss Via SMS Eller E-post\nFri Frakt Inom EU'
 assert.equal(convertCase(sample,'sentence','sv',true),'Så här returnerar du en vara\nKontakta oss via SMS eller e-post\nFri frakt inom EU')
 assert.equal(convertCase('  första raden\n\n  andra raden\r\ntredje raden','sentence','sv',true),'  Första raden\n\n  Andra raden\r\nTredje raden')
 assert.equal(convertCase('first line\u2028second line\u2029third line','sentence','en',true),'First line\u2028Second line\u2029Third line')
 assert.equal(convertCase('one line. another sentence! last one?','sentence','en',true),'One line. Another sentence! Last one?')
})
