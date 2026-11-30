import { LIX_BANDS } from './readability-bands.ts'
import { ARTICLE_EXAMPLE_INPUTS as inputs } from '../content/articles.ts'
import type { ArticleLocale } from '../content/article-types.ts'
import { analyzeText, englishReadability, lix, readingTime } from './text.ts'
import { buildPalette, checkPalette, contrastPair, suggestContrast } from './colour.ts'

export const ARTICLE_EXAMPLE_IDS = ['lix-interpretation', 'flesch-worked', 'lix-worked', 'lix-before-after', 'counting-rules', 'reading-speaking-time', 'contrast-pairs', 'contrast-fix', 'brand-palette'] as const
export type ArticleExampleId = typeof ARTICLE_EXAMPLE_IDS[number]
export type ExampleTable = { caption: string; headers: string[]; rows: (string | number)[][] }
export type ArticleExample = { id: ArticleExampleId; title: string; samples: { label: string; text: string }[]; tables: ExampleTable[]; notes: string[]; links?: { title: string; href: string }[] }
const format = (value: number | null, locale: ArticleLocale, digits = 2) => value === null ? '—' : new Intl.NumberFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { maximumFractionDigits: digits }).format(value)
const colourLink = (foreground: string, background: string) => `/tools/contrast?${new URLSearchParams({ foreground, background })}`

export function articleExample(id: string, locale: ArticleLocale): ArticleExample {
  const sv = locale === 'sv'
  const base = { id: id as ArticleExampleId, samples: [], tables: [], notes: [] }
  if (id === 'lix-interpretation') {
    return { ...base, title: sv ? 'Legiblys ungefärliga tolkningsskala' : 'Legibly’s approximate interpretation scale', tables: [{ caption: sv ? 'Texttyperna är exempel, inte verifierade nivåkrav' : 'Text types are illustrations, not verified level requirements', headers: ['LIX', sv ? 'Beskrivning' : 'Description', sv ? 'Exempel på texttyp' : 'Illustrative text type'], rows: LIX_BANDS.map(band => [band.range[locale], band.label[locale], band.example![locale]]) }], notes: [sv ? 'Legibly har valt dessa sex intervall som en grov vägledning. De skiljer sig från femintervallstabellen på lix.se. Ett exakt gränsvärde hör till nästa intervall, till exempel 30 till Medel. Texttyperna är exempel och skalan avgör inte vem som kan förstå en viss text.' : 'Legibly uses these six bands as rough guidance. They differ from the five-band table on lix.se. An exact cutoff belongs to the next band, for example 30 is Medium. Text types are illustrative; the scale does not establish who can understand a passage.'] }
  }
  if (id === 'flesch-worked') {
    const result = englishReadability(inputs.fleschWorked)
    return { ...base, title: sv ? 'Ett genomräknat engelskt exempel' : 'A fully worked English example',
      samples: [{ label: sv ? 'Påhittad engelsk exempeltext' : 'Original synthetic English sample', text: inputs.fleschWorked }],
      tables: [{ caption: sv ? 'Samma motor som verktyget för engelsk läsbarhet' : 'Calculated by the English readability tool’s engine', headers: [sv ? 'Mått' : 'Measure', sv ? 'Värde' : 'Value'], rows: [
        [sv ? 'Ord' : 'Words', result.words], [sv ? 'Meningar' : 'Sentences', result.sentences], [sv ? 'Uppskattade stavelser' : 'Estimated syllables', result.syllables], ['Flesch Reading Ease', format(result.flesch, locale)], ['Flesch–Kincaid Grade Level', format(result.grade, locale)],
      ] }], notes: [
        sv ? 'We (1), explain (2), the (1), simple (2), text (1), Then (1), we (1), review (2), each (1), sentence (2): 14 stavelser i 10 ord och 2 meningar.' : 'We (1), explain (2), the (1), simple (2), text (1), Then (1), we (1), review (2), each (1), sentence (2): 14 syllables in 10 words and 2 sentences.',
        'ASL = 10 / 2 = 5; ASW = 14 / 10 = 1.4.',
        `Reading Ease = 206.835 − 1.015 × 5 − 84.6 × 1.4 ≈ ${format(result.flesch, locale)}.`,
        `Grade Level = 0.39 × 5 + 11.8 × 1.4 − 15.59 ≈ ${format(result.grade, locale)}.`,
        sv ? 'Det korta exemplet visar beräkningen, inte en garanterad läsnivå. Stavelser uppskattas från stavningen.' : 'This short sample demonstrates the calculation, not a guaranteed reading level. Syllables are estimated from spelling.',
      ] }
  }
  if (id === 'lix-worked') {
    const analysis = analyzeText(inputs.lixWorked, 'sv'), result = lix(inputs.lixWorked)
    return { ...base, title: sv ? 'Ett räknat exempel' : 'A worked Swedish example',
      samples: [{ label: sv ? 'Syntetisk exempeltext' : 'Synthetic Swedish example', text: inputs.lixWorked }],
      tables: [{ caption: sv ? 'Indata och resultat från Legiblys LIX-motor' : 'Inputs and result from Legibly’s LIX engine', headers: [sv ? 'Mått' : 'Measure', sv ? 'Värde' : 'Value'], rows: [
        [sv ? 'Ord' : 'Words', result.words], [sv ? 'Meningar' : 'Sentences', result.sentences],
        [sv ? 'Ord med fler än sex bokstäver' : 'Words with more than six letters', result.longWords], ['LIX', format(result.score, locale)],
      ] }],
      notes: [
        `${sv ? 'Ordsegment' : 'Word segments'}: ${analysis.tokens.map(token => token.text).join(' · ')}.`,
        `${sv ? 'Långa ord' : 'Long words'}: ${result.longWordList.join(', ')}.`,
        `9 / 2 + 100 × 2 / 9 = 26.722222… ≈ ${format(result.score, locale)}.`,
        sv ? '”Eleverna” räknas som långt enligt formeln, även om läsaren känner ordet väl. Resultatet bedömer inte förståelse.' : '“Eleverna” counts as long under the formula even if readers know it well. The result does not measure comprehension.',
      ] }
  }
  if (id === 'lix-before-after') {
    const before = sv ? inputs.readabilityBefore : inputs.readabilityBeforeEn
    const after = sv ? inputs.readabilityAfter : inputs.readabilityAfterEn
    const samples = [{ label: sv ? 'Före' : 'Before', text: before }, { label: sv ? 'Efter' : 'After', text: after }]
    const rows = samples.map(sample => {
      if (sv) { const r = lix(sample.text); return [sample.label, r.words, r.sentences, r.longWords, format(r.score, locale)] }
      const r = englishReadability(sample.text); return [sample.label, r.words, r.sentences, r.syllables, format(r.flesch, locale), format(r.grade, locale)]
    })
    return { ...base, title: sv ? 'Samma instruktion, två formuleringar' : 'Two versions of an instruction', samples,
      tables: [{ caption: sv ? 'Svensk LIX-jämförelse' : 'English Flesch comparison, with estimated syllables', headers: sv ? ['Version', 'Ord', 'Meningar', 'Långa ord', 'LIX'] : ['Version', 'Words', 'Sentences', 'Estimated syllables', 'Reading Ease', 'Grade level'], rows }],
      notes: [sv ? 'Eftertexten anger först vad läsaren ska göra och delar upp instruktionen. Bedöm också om information saknas: ett lägre LIX bevisar inte att instruktionen är bättre.' : 'The revision puts the reader’s action first and splits the instruction. The English scores use estimated syllables and can fall outside familiar ranges. A higher Reading Ease or lower grade estimate does not prove that the instruction is better.'] }
  }
  if (id === 'counting-rules') {
    const result = analyzeText(inputs.countingSample, locale)
    return { ...base, title: sv ? 'Bindestreck, tal och en familjeemoji' : 'A hyphen, a number and a family emoji',
      samples: [{ label: sv ? 'Syntetiskt testfall' : 'Synthetic test case', text: inputs.countingSample }],
      tables: [{ caption: sv ? 'Faktisk segmentering i Legibly' : 'Actual Legibly segmentation', headers: [sv ? 'Mått' : 'Measure', sv ? 'Värde' : 'Value'], rows: [
        [sv ? 'Ord' : 'Words', result.words], [sv ? 'Unika ord' : 'Unique words', result.uniqueWords],
        [sv ? 'Tecken som användaren ser dem' : 'User-perceived characters', result.characters],
        [sv ? 'Tecken utan blanktecken' : 'Characters without whitespace', result.charactersWithoutWhitespace],
        [sv ? 'Unicode-kodpunkter' : 'Unicode code points', result.codePoints], ['UTF-8 bytes', result.utf8Bytes],
      ] }],
      notes: [`${sv ? 'Ordsegment' : 'Word segments'}: ${result.tokens.map(token => token.text).join(' · ')}.`,
        sv ? 'E-post delas vid bindestrecket, talet räknas som ett ordlikt segment och emojin är inget ord. Familjeemojin är ett synligt tecken men består av flera kodpunkter.' : 'E-post splits at its hyphen, the number is one word-like segment, and the emoji is not a word. The family emoji is one user-perceived character composed of several code points.',
        sv ? 'Blanktecken omfattar bland annat mellanslag och radbrytningar. Reglerna är en metod, inte ett påstående om att andra räknare är fel.' : 'Whitespace includes spaces and line breaks. These rules describe a method, not a claim that other counters are wrong.'] }
  }
  if (id === 'reading-speaking-time') {
    const text = sv ? inputs.readingSv : inputs.readingEn, words = analyzeText(text, locale).words
    const paces = [{ label: sv ? 'Läsning' : 'Reading', pace: 200 }, { label: sv ? 'Läsning' : 'Reading', pace: 250 }, { label: sv ? 'Tal' : 'Speaking', pace: 120 }, { label: sv ? 'Tal' : 'Speaking', pace: 150 }]
    return { ...base, title: sv ? 'En text, fyra valda takter' : 'One text, four chosen paces',
      samples: [{ label: sv ? 'Syntetisk text med 120 ord' : 'Synthetic 120-word text', text }],
      tables: [{ caption: sv ? 'Uppskattning, utan extra tid för pauser eller frågor' : 'Estimates, without extra pauses or questions', headers: sv ? ['Användning', 'Ord', 'Ord/minut', 'Sekunder'] : ['Use', 'Words', 'Words/minute', 'Seconds'], rows: paces.map(({ label, pace }) => [label, words, pace, format(readingTime(text, pace, locale) * 60, locale, 1)]) }],
      notes: [sv ? 'Formeln är ord / valda ord per minut. Takterna är exempelinställningar, inte garanterade hastigheter. Lägg separat tid för frågor, betoning och pauser.' : 'The calculation is words / chosen words per minute. Paces are example settings, not guaranteed speeds. Add separate time for questions, emphasis and pauses.'] }
  }
  if (id === 'contrast-pairs') {
    return { ...base, title: sv ? 'Tre kontrollerade färgpar' : 'Three verified colour pairs', tables: [{
      caption: sv ? 'Normal text, AA-gräns 4,5:1; beslut före avrundning' : 'Normal text, AA threshold 4.5:1; decisions before rounding',
      headers: sv ? ['Text', 'Bakgrund', 'Kontrast', 'AA, normal text'] : ['Text', 'Background', 'Contrast', 'AA normal text'],
      rows: inputs.contrastPairs.map(pair => { const result = contrastPair(pair.foreground, pair.background); return [pair.foreground, pair.background, `${format(result.ratio, locale, 4)}:1`, result.aa ? (sv ? 'Uppfyller gränsen' : 'Meets threshold') : (sv ? 'Under gränsen' : 'Below threshold')] }),
    }], notes: [sv ? 'Gränsen jämförs med det oavrundade värdet. Exempelvis är #777777 på vitt under 4,5:1 även om en grov avrundning kan dölja skillnaden.' : 'Threshold checks use the unrounded ratio. For example, #777777 on white is below 4.5:1 even if coarse rounding hides the difference.'],
      links: inputs.contrastPairs.map(pair => ({ title: `${pair.foreground} / ${pair.background}`, href: colourLink(pair.foreground, pair.background) })) }
  }
  if (id === 'contrast-fix') {
    const suggestions = [inputs.contrastFix, { foreground: inputs.brandPalette[3], background: '#ffffff', target: 4.5 }].map(pair => ({ original: pair, suggestion: suggestContrast(pair) }))
    return { ...base, title: sv ? 'Kontrollerade alternativ, inte ungefärliga godkännanden' : 'Verified alternatives, not approximate passes', tables: [{
      caption: sv ? 'Bakgrunden låst till vitt, målet 4,5:1' : 'Background locked to white, target 4.5:1',
      headers: sv ? ['Före', 'Kontrast före', 'Alternativ', 'Verifierad kontrast'] : ['Before', 'Before contrast', 'Alternative', 'Verified contrast'],
      rows: suggestions.map(({ original, suggestion }) => [original.foreground, `${format(contrastPair(original.foreground, original.background).ratio, locale, 4)}:1`, suggestion?.colour ?? '—', suggestion ? `${format(contrastPair(suggestion.foreground, suggestion.background).ratio, locale, 4)}:1` : '—']),
    }], notes: [sv ? 'Sökningen håller HSL-nyans och mättnad fasta och jämför 2 049 ljushetssteg med euklidiskt avstånd i linjär sRGB. Det är inte en global perceptuell optimering. Varje avrundat HEX-alternativ kontrolleras igen mot gränsen.' : 'The search holds HSL hue and saturation fixed and compares 2,049 lightness samples using Euclidean distance in linear sRGB. It is not a global perceptual optimum. Every rounded HEX candidate is checked again against the threshold.'],
      links: suggestions.flatMap(({ suggestion }) => suggestion ? [{ title: `${suggestion.foreground} / ${suggestion.background}`, href: colourLink(suggestion.foreground, suggestion.background) }] : []) }
  }
  if (id === 'brand-palette') {
    const palette = checkPalette([...inputs.brandPalette]), roles = buildPalette(inputs.brandPalette[2])
    return { ...base, title: sv ? 'En syntetisk blå palett i faktiska kombinationer' : 'A synthetic blue palette in actual combinations', tables: [
      { caption: sv ? 'Alla sex par från fyra opaka färger' : 'All six pairs from four opaque colours', headers: sv ? ['Färg A', 'Färg B', 'Kontrast', 'Normal text AA'] : ['Colour A', 'Colour B', 'Contrast', 'Normal text AA'], rows: palette.pairs.map(pair => [pair.foreground, pair.background, `${format(pair.ratio, locale, 3)}:1`, pair.aa ? (sv ? 'Ja' : 'Yes') : (sv ? 'Nej' : 'No')]) },
      { caption: sv ? 'Exempel på roller och tillstånd' : 'Example roles and states', headers: sv ? ['Förgrund', 'Bakgrund', 'Kontrast', 'Vald gräns'] : ['Foreground', 'Background', 'Contrast', 'Chosen threshold'], rows: roles.checks.map(check => [check.foreground, check.background, `${format(check.ratio, locale, 3)}:1`, `${check.required}:1`]) },
    ], notes: [sv ? 'Att två färger fungerar för normal text gör inte hela paletten tillgänglig. Välj en användning, kontrollera rätt gräns och testa fokus, hovring och felmeddelanden i sitt sammanhang.' : 'Two colours working for normal text does not make an entire palette accessible. Choose a use, apply its threshold, and check focus, hover and error states in context.'] }
  }
  throw new Error(`Unknown article example: ${id}`)
}
