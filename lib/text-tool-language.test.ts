import test from 'node:test'
import assert from 'node:assert/strict'
import { detectTextToolLanguage, textToolLanguage } from './text-tool-language.ts'
test('text-tool language detection uses Swedish letters and common words, leaving weak evidence unknown', () => {
 assert.equal(detectTextToolLanguage('Vi läser en text och berättar vad den säger.'), 'sv')
 assert.equal(detectTextToolLanguage('Det som vi har att skriva om finns i texten.'), 'sv')
 assert.equal(detectTextToolLanguage('The text is short and you can read it with us.'), 'en')
 for (const input of ['', 'the', 'Örebro Stockholm Åmål', 'the och that att', 'مرحبا بالعالم هذا مثال']) assert.equal(detectTextToolLanguage(input), null, input)
})
test('fixed readability languages cannot be overridden, while other tools retain valid custom languages', () => {
 assert.equal(textToolLanguage('lix', 'The text is in English and it is short.', 'en', 'en'), 'sv')
 assert.equal(textToolLanguage('readability', 'Vi läser texten och den är kort.', 'sv', 'sv'), 'en')
 assert.equal(textToolLanguage('word-counter', 'The text is short and you can read it.', 'sv'), 'en')
 assert.equal(textToolLanguage('word-counter', 'The text is short and you can read it.', 'sv', 'tr'), 'tr')
 assert.equal(textToolLanguage('frequency', 'مرحبا بالعالم', 'sv', 'ar'), 'ar')
 assert.equal(textToolLanguage('line-sorter', '', 'sv'), 'sv')
 assert.throws(() => textToolLanguage('compare', '', 'sv', 'en_US'), RangeError)
})
