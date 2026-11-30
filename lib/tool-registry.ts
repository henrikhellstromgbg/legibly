export type ToolCategory='text'|'colour'|'website'|'documentation'
export type ToolLocale='sv'|'en'
export type ToolDefinition={id:number;slug:string;icon?:string;pageTitle?:Record<ToolLocale,string>;intro?:Record<ToolLocale,string>;category:ToolCategory;title:Record<ToolLocale,string>;description:Record<ToolLocale,string>;kind:'text'|'colour'|'website'|'document';dependency:'browser'|'worker';ready:boolean;testStatus:'pending'|'verified'}
const entries:[number,string,ToolCategory,ToolDefinition['kind'],string,string,string,string,string?][]=[
[1,"word-counter","text","text","Räkna ord","Count words","Ord, meningar och stycken i din text.","Count words, sentences and paragraphs in your text.","rakna-ord.svg"],
[2,"character-counter","text","text","Räkna tecken","Count characters","Tecken med och utan mellanslag.","Count characters with and without spaces.","rakna-tecken.svg"],
[3,"reading-time","text","text","Beräkna lästid","Estimate reading time","Hur lång tid tar texten att läsa?","See how long your text may take to read.","lastid.svg"],
[4,"speaking-time","text","text","Beräkna taltid","Estimate speaking time","Hur lång tid tar det att läsa upp texten?","See how long your script may take to say.","taltid.svg"],
[5,"lix","text","text","LIX-räknare","LIX calculator","Hur lätt är din svenska text att läsa?","See how easy your Swedish text is to read.","lix.svg"],
[6,"readability","text","text","Engelsk läsbarhet","English readability","Flesch och Flesch–Kincaid för engelsk text.","Check English text with Flesch and Flesch–Kincaid.","engelsk-lasbarhet.svg"],
[7,"text-quality","text","text","Granska textens stil","Review your writing","Hitta upprepningar, långa meningar och dubbla ord.","Find repeated words, long sentences and extra spaces.","textens-stil.svg"],
[8,"frequency","text","text","Ord- och frasfrekvens","Word and phrase frequency","Se vilka ord och fraser du upprepar.","See which words and phrases you repeat.","frekvens.svg"],
[9,"compare","text","text","Jämför texter","Compare texts","Se ändringarna och om texten blev lättare.","See what changed and compare how each text reads.","jamfor-texter.svg"],
[10,"case-converter","text","text","Ändra skiftläge","Change letter case","Gör om till VERSALER, gemener eller meningsfall.","Switch to UPPERCASE, lowercase or sentence case.","skiftlage.svg"],
[11,"text-cleaner","text","text","Rensa text","Clean up text","Ta bort dubbla mellanslag och osynliga tecken.","Remove extra spaces and hidden marks.","rensa-text.svg"],
[12,"duplicate-lines","text","text","Ta bort dubbletter","Remove duplicates","Få tillbaka varje rad i listan en gång.","Keep each line in your list just once.","dubbla-rader.svg"],
[13,"line-sorter","text","text","Sortera rader","Sort lines","Bokstavsordning med å, ä och ö rätt.","Put your list in order from A to Z.","sortera-rader.svg"],
[14,"plain-text","text","text","Gör om HTML till text","Turn HTML into text","Klistra in HTML eller Markdown, få ren text.","Paste HTML or Markdown to get plain text.","vanlig-text.svg"],
[15,"contrast","colour","colour","Kontrastkontroll","Contrast checker","Klarar dina färger kontrastkraven?","Check if your colours meet contrast rules.","kontrastkontroll.svg"],
[16,"contrast-fixer","colour","colour","Förbättra kontrasten","Fix low contrast","Hitta en färg som klarar kraven.","Find a colour that meets the contrast rules.","forbattra-kontrast.svg"],
[17,"palette-checker","colour","colour","Kontrollera en palett","Check a palette","Se vilka färger som fungerar ihop.","See which colours work well in pairs.","kontrollera-palett.svg"],
[18,"palette-builder","colour","colour","Bygg en tillgänglig palett","Build an accessible palette","Från en varumärkesfärg till färgpar och CSS.","Turn a brand colour into checked colour pairs.","bygg-palett.svg"],
[19,"colour-converter","colour","colour","Konvertera färger","Convert colours","HEX, RGB och HSL åt alla håll.","Switch between HEX, RGB and HSL colour codes.","konvertera-farger.svg"],
[20,"colour-vision","colour","colour","Simulera färgblindhet","Simulate colour blindness","Se hur färgerna kan uppfattas vid färgblindhet.","See how colours may look with colour blindness.","fargseende.svg"],
[21,"typography","colour","colour","Prova typografi","Try type styles","Testa storlek, radlängd och radavstånd.","Try text size, line length and line spacing.","typografi.svg"],
[22,"accessibility-scan","website","website","Skanna tillgänglighet","Scan accessibility","Automatisk kontroll av en hel webbsida.","Run free checks on a web page.","skanna.svg"],
[23,"heading-outline","website","website","Granska rubriker","Review headings","Se sidans rubriker i ordning.","See the page headings in order.","rubriker.svg"],
[24,"image-alternatives","website","website","Kontrollera alt-texter","Check image alt text","Hitta bilder som saknar alt-text.","Find images with no alt text.","bildtexter.svg"],
[25,"link-text","website","website","Granska länktexter","Review link text","Hitta otydliga länkar som ”Läs mer”.","Find vague links such as “Read more”.","lanktexter.svg"],
[26,"form-labels","website","website","Granska formulärfält","Review form fields","Hitta fält som saknar etikett.","Find fields with no clear label.","formularfalt.svg"],
[27,"page-metadata","website","website","Kontrollera sidmetadata","Check page details","Titel, beskrivning och språk på sidan.","Check the page title, summary and language.","metadata.svg"],
[28,"page-readability","website","website","Läsbarhet på en sida","Page readability","Se hur lättläst sidans text är.","Check how easy the page text is to read.","lasbarhet-sida.svg"],
[29,"broken-links","website","website","Hitta trasiga länkar","Find broken links","Se vilka länkar som inte fungerar.","See which links do not work.","lankmal.svg"],
[30,"text-spacing","documentation","document","Testa textavstånd","Test text spacing","Klarar texten större avstånd och smal skärm?","Try more space and a narrow screen.","textavstand.svg"],
[31,"testing-checklist","documentation","document","Checklista för tillgänglighet","Accessibility checklist","Tio tester du gör själv.","Ten checks you can do yourself.","checklista.svg"],
[32,"accessibility-information","documentation","document","Utkast till tillgänglighetsredogörelse","Draft an accessibility statement","För offentlig sektor, EAA eller frivillig information.","Create a draft for your site or service.","tillganglighetsinformation.svg"],
]
export const TOOLS:ToolDefinition[]=entries.map(([id,slug,category,kind,sv,en,descriptionSv,descriptionEn,icon])=>({id,slug,icon,...(slug==='duplicate-lines'?{pageTitle:{sv:'Ta bort dubbletter i en lista',en:'Remove duplicates from a list'},intro:{sv:'Klistra in en lista med en sak per rad och få varje rad en gång, i samma ordning.',en:'Paste one item per line to get each line once, in the same order.'}}:{}),category,kind,title:{sv,en},description:{sv:descriptionSv,en:descriptionEn},dependency:kind==='website'?'worker':'browser',ready:true,testStatus:'verified'}))
export function findTool(slug:string){return TOOLS.find(tool=>tool.slug===slug)}
export const CATEGORIES:Record<ToolCategory,Record<ToolLocale,string>>={text:{sv:'Text och läsbarhet',en:'Text and readability'},colour:{sv:'Färg och typografi',en:'Colour and typography'},website:{sv:'Granska en webbsida',en:'Review a web page'},documentation:{sv:'Egna tester och dokument',en:'Your own checks and records'}}
export function urlToolsAvailable(){return process.env.LEGIBLY_URL_TOOLS_ENABLED==='true'||!process.env.VERCEL}
export function availableTools(){return TOOLS.filter(tool=>tool.ready&&(tool.dependency!=='worker'||urlToolsAvailable()))}

/** The homepage is the canonical scanner; its original tool route remains usable. */
export function toolPath(slug: string) { return slug === 'accessibility-scan' ? '/' : `/tools/${slug}` }
