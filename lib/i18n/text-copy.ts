export const textTechnicalLabels = {
  format: 'Format', html: 'HTML', markdown: 'Markdown', lix: 'LIX', flesch: 'Flesch',
  readingEase: 'Flesch Reading Ease', gradeLevel: 'Flesch–Kincaid Grade Level', formulas: 'Flesch / Flesch–Kincaid',
  formula: 'Reading Ease = 206.835 − 1.015 × words/sentences − 84.6 × syllables/words. Grade = 0.39 × words/sentences + 11.8 × syllables/words − 15.59.',
}

export function textGradeLabel(grade: number, swedish: boolean) {
  const year = Math.round(grade)
  return swedish ? `Ungefär amerikansk årskurs ${year}.` : `About U.S. grade ${year}.`
}

export function textQualityLabel(kind: string, sv: boolean) {
 const labels: Record<string, [string,string]> = {'duplicate-word':['Dubbla ord','Duplicate words'],'long-sentence':['Långa meningar','Long sentences'],'long-paragraph':['Långa stycken','Long paragraphs'],spacing:['Mellanslag','Spaces'],'punctuation-spacing':['Skiljetecken','Punctuation'],'possible-passive':['Möjlig passiv form','Possible passive voice'],style:['Stil','Style'],'repeated-phrase':['Upprepade fraser','Repeated phrases'],'repeated-word':['Upprepade ord','Repeated words']}
 return labels[kind]?.[sv ? 0 : 1] ?? kind
}
