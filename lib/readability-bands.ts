/** Presentation only. Raw engine scores and rule thresholds are unchanged. */
export type ReadabilityLocale = 'sv' | 'en'
type Copy = Record<ReadabilityLocale,string>
export type ReadabilityBand = { min: number; label: Copy; example?: Copy; range: Copy }
// Owner-requested six-band orientation, not the conventional five-band lix.se table.
export const LIX_BANDS: readonly ReadabilityBand[] = [
 {min:0,range:{sv:'Under 25',en:'Below 25'},label:{sv:'Mycket lätt',en:'Very easy'},example:{sv:'barnböcker',en:'children’s books'}},
 {min:25,range:{sv:'25–30',en:'25–30'},label:{sv:'Lätt',en:'Easy'},example:{sv:'enkla texter',en:'simple texts'}},
 {min:30,range:{sv:'30–40',en:'30–40'},label:{sv:'Medel',en:'Medium'},example:{sv:'dagstidningar och skönlitteratur',en:'newspapers and fiction'}},
 {min:40,range:{sv:'40–50',en:'40–50'},label:{sv:'Svår',en:'Difficult'},example:{sv:'sakinformation',en:'factual information'}},
 {min:50,range:{sv:'50–60',en:'50–60'},label:{sv:'Mycket svår',en:'Very difficult'},example:{sv:'facktexter',en:'specialist texts'}},
 {min:60,range:{sv:'60 eller mer',en:'60 or more'},label:{sv:'Extremt svår',en:'Extremely difficult'},example:{sv:'forskning och myndighetstext',en:'research and official texts'}},
]
export const FLESCH_BANDS: readonly ReadabilityBand[] = [
 {min:-Infinity,range:{sv:'Under 30',en:'Below 30'},label:{sv:'Mycket svår',en:'Very difficult'}},
 {min:30,range:{sv:'30–50',en:'30–50'},label:{sv:'Svår',en:'Difficult'}},
 {min:50,range:{sv:'50–60',en:'50–60'},label:{sv:'Ganska svår',en:'Fairly difficult'}},
 {min:60,range:{sv:'60–70',en:'60–70'},label:{sv:'Normal',en:'Standard'}},
 {min:70,range:{sv:'70–80',en:'70–80'},label:{sv:'Ganska lätt',en:'Fairly easy'}},
 {min:80,range:{sv:'80–90',en:'80–90'},label:{sv:'Lätt',en:'Easy'}},
 {min:90,range:{sv:'90 eller mer',en:'90 or more'},label:{sv:'Mycket lätt',en:'Very easy'}},
]
export function readabilityBand(score: number | null, kind: 'lix' | 'flesch'): ReadabilityBand | null {
 if(score===null||!Number.isFinite(score))return null
 return [...(kind==='lix'?LIX_BANDS:FLESCH_BANDS)].reverse().find(band=>score>=band.min)??null
}
