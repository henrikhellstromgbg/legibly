import { uiCopy } from './ui-copy'

export const textTechnicalLabels = {
  format: 'Format', html: 'HTML', markdown: 'Markdown', lix: 'LIX', flesch: 'Flesch',
  readingEase: 'Flesch Reading Ease', gradeLevel: 'Flesch–Kincaid Grade Level', formulas: 'Flesch / Flesch–Kincaid',
  formula: 'Reading Ease = 206.835 − 1.015 × words/sentences − 84.6 × syllables/words. Grade = 0.39 × words/sentences + 11.8 × syllables/words − 15.59.',
}

export function textGradeLabel(grade: number, swedish: boolean) {
  const year = Math.round(grade)
  return swedish ? `Ungefär amerikansk årskurs ${year}.` : `About U.S. grade ${year}.`
}

export function textMethodPoints(slug: string, sv: boolean): string[] {
  const commonWords = uiCopy("tools-texttool-words-and-sentences-follow-the-text-language-we-use-the-browser-s-intl-segmenter", sv)
  switch (slug) {
    case 'word-counter': return [commonWords, uiCopy("tools-texttool-numbers-count-as-words-emoji-do-not-a-hyphen-can-split-a-word", sv), uiCopy("tools-texttool-unique-words-ignore-case-blank-lines-separate-paragraphs", sv)]
    case 'character-counter': return [uiCopy("tools-texttool-we-count-visible-characters-including-emoji-without-spaces-also-leaves-out-tabs-", sv), uiCopy("tools-texttool-search-titles-and-descriptions-depend-on-display-space-not-a-fixed-character-cou", sv)]
    case 'reading-time': case 'speaking-time': return [uiCopy("tools-texttool-time-is-the-word-count-divided-by-your-chosen-words-per-minute-pauses-and-images", sv), commonWords]
    case 'lix': return [uiCopy("tools-texttool-lix-is-for-swedish-text-words-sentences-100-long-words-words", sv), uiCopy("tools-texttool-long-words-have-more-than-six-letters-and-appear-in-yellow-sentences-over-30-wor", sv), uiCopy("tools-texttool-the-underline-is-not-part-of-the-formula-legibly-s-scale-is-a-rough-guide-and-th", sv), commonWords]
    case 'readability': return [uiCopy("tools-texttool-these-formulas-are-for-english-syllables-are-estimated-from-spelling-names-numbe", sv), textTechnicalLabels.formula, uiCopy("tools-texttool-grade-level-uses-a-u-s-school-scale-not-the-reader-s-age-results-can-fall-outsid", sv), commonWords]
    case 'text-quality': return [uiCopy("tools-texttool-we-look-for-repetition-long-sentences-spaces-and-selected-style-choices-in-swedi", sv), uiCopy("tools-texttool-this-is-not-a-full-language-review-repetition-and-passive-voice-may-be-intended-", sv), commonWords]
    case 'frequency': return [uiCopy("tools-texttool-word-comparisons-ignore-case-the-share-is-based-on-the-words-or-phrases-left-aft", sv), uiCopy("tools-texttool-phrases-with-excluded-words-are-left-out-we-do-not-join-words-across-gaps-to-cre", sv), commonWords]
    case 'compare': return [uiCopy("tools-texttool-green-with-plus-shows-additions-red-with-minus-shows-removals-both-texts-use-the", sv), uiCopy("tools-texttool-lower-lix-or-higher-flesch-does-not-by-itself-show-that-an-edit-makes-the-text-b", sv), uiCopy("tools-texttool-this-is-local-text-comparison-not-a-plagiarism-check-large-differences-are-bound", sv)]
    case 'case-converter': return [uiCopy("tools-texttool-sentence-case-starts-sentences-with-a-capital-the-last-mode-starts-each-word-wit", sv), uiCopy("tools-texttool-acronyms-such-as-eu-and-sms-can-be-kept-text-in-capitals-is-changed-without-trea", sv), uiCopy("tools-texttool-the-language-comes-from-the-text-or-an-earlier-choice-it-can-affect-letter-case", sv)]
    case 'text-cleaner': return [uiCopy("tools-texttool-you-choose-which-spaces-line-breaks-and-invisible-characters-to-change-your-inpu", sv), uiCopy("tools-texttool-invisible-characters-here-means-u-200b-and-u-feff-zwj-which-can-form-part-of-emo", sv), uiCopy("tools-texttool-up-to-200-invisible-characters-are-marked-in-a-copy-repeated-spaces-are-counted-", sv)]
    case 'duplicate-lines': return [uiCopy("tools-texttool-the-first-copy-keeps-its-content-and-position-settings-control-which-lines-are-t", sv), uiCopy("tools-texttool-blank-lines-are-counted-separately-and-kept-or-removed-as-you-choose", sv), uiCopy("tools-texttool-comparisons-use-unicode-nfc-text-language-can-affect-comparisons-that-ignore-cas", sv)]
    case 'line-sorter': return [uiCopy("tools-texttool-swedish-sorts-and-after-z-line-2-comes-before-line-10", sv), uiCopy("tools-texttool-the-language-sets-letter-order-you-choose-whether-blank-lines-and-duplicates-are", sv)]
    case 'plain-text': return [uiCopy("tools-texttool-the-code-does-not-run-scripts-styles-and-embedded-content-are-removed-no-images-", sv), uiCopy("tools-texttool-common-html-and-markdown-forms-are-supported-lists-become-lines-with-hyphens-you", sv)]
    default: return []
  }
}

export function textQualityLabel(kind: string, sv: boolean) {
 const labels: Record<string, [string,string]> = {'duplicate-word':['Dubbla ord','Duplicate words'],'long-sentence':['Långa meningar','Long sentences'],'long-paragraph':['Långa stycken','Long paragraphs'],spacing:['Mellanslag','Spaces'],'punctuation-spacing':['Skiljetecken','Punctuation'],'possible-passive':['Möjlig passiv form','Possible passive voice'],style:['Stil','Style'],'repeated-phrase':['Upprepade fraser','Repeated phrases'],'repeated-word':['Upprepade ord','Repeated words']}
 return labels[kind]?.[sv ? 0 : 1] ?? kind
}
