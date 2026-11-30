export type ToolCategory='text'|'colour'|'website'|'documentation'
export type ToolLocale='sv'|'en'
export type ToolDefinition={id:number;slug:string;icon?:string;category:ToolCategory;title:Record<ToolLocale,string>;description:Record<ToolLocale,string>;kind:'text'|'colour'|'website'|'document';dependency:'browser'|'worker';ready:boolean;testStatus:'pending'|'verified'}
const entries:[number,string,ToolCategory,ToolDefinition['kind'],string,string,string,string,string?][]=[
[1,'word-counter','text','text','Räkna ord','Word counter','Ord, meningar och stycken med tydliga räkneregler.','Words, sentences and paragraphs with explicit counting rules.','rakna-ord.svg'],
[2,'character-counter','text','text','Räkna tecken','Character counter','Tecken som du ser dem, med och utan blanksteg.','User-perceived characters with and without whitespace.','rakna-tecken.svg'],
[3,'reading-time','text','text','Beräkna lästid','Reading time','Anpassa lästakten och se en uppskattning.','Adjust the reading pace and see an estimate.','lastid.svg'],
[4,'speaking-time','text','text','Beräkna taltid','Speaking time','Planera manus med valbar talhastighet.','Plan a script with an adjustable speaking pace.','taltid.svg'],
[5,'lix','text','text','LIX-räknare','Swedish LIX checker','Undersök svensk text med LIX och konkreta belägg.','Inspect Swedish text with LIX and concrete evidence.','lix.svg'],
[6,'readability','text','text','Engelsk läsbarhet','English readability','Flesch och Flesch–Kincaid för engelsk text.','Flesch and Flesch–Kincaid for English text.','engelsk-lasbarhet.svg'],
[7,'text-quality','text','text','Granska textens stil','Text quality','Hitta upprepningar och redigerbara stilförslag.','Find repetition and editable style suggestions.','textens-stil.svg'],
[8,'frequency','text','text','Ord- och frasfrekvens','Word and phrase frequency','Se återkommande ord och fraser med valbara stoppord.','Inspect repeated words and phrases with configurable stopwords.','frekvens.svg'],
[9,'compare','text','text','Jämför texter','Compare text','Se vad som ändrats och jämför läsbarhet.','See changes and compare readability.','jamfor-texter.svg'],
[10,'case-converter','text','text','Ändra skiftläge','Case converter','Förhandsgranska versaler, gemener och meningsfall.','Preview uppercase, lowercase and sentence case.','skiftlage.svg'],
[11,'text-cleaner','text','text','Rensa text','Text cleaner','Förhandsgranska blanksteg, radbrytningar och osynliga tecken.','Preview whitespace, line breaks and invisible characters.','rensa-text.svg'],
[12,'duplicate-lines','text','text','Ta bort dubbla rader','Remove duplicate lines','Rensa en lista från upprepade rader. Behåll den första av varje och kopiera resultatet.','Remove repeated lines from a list. Keep the first copy of each and copy the result.','dubbla-rader.svg'],
[13,'line-sorter','text','text','Sortera rader','Line sorter','Sortera med svenska eller engelska språkregler.','Sort with Swedish or English locale rules.','sortera-rader.svg'],
[14,'plain-text','text','text','Extrahera vanlig text','Plain-text extractor','Gör HTML eller Markdown till text utan att köra innehållet.','Turn HTML or Markdown into text without executing it.','vanlig-text.svg'],
[15,'contrast','colour','colour','Kontrastkontroll','Contrast checker','Kontrollera färgpar, genomskinlighet och AA/AAA-gränser.','Check colour pairs, transparency and AA/AAA thresholds.','kontrastkontroll.svg'],
[16,'contrast-fixer','colour','colour','Förbättra kontrasten','Contrast fixer','Hitta och verifiera ett närliggande färgalternativ.','Find and verify a nearby colour alternative.','forbattra-kontrast.svg'],
[17,'palette-checker','colour','colour','Kontrollera en palett','Palette checker','Jämför kontrasten mellan färger i din palett.','Compare contrast between colours in your palette.','kontrollera-palett.svg'],
[18,'palette-builder','colour','colour','Bygg en användbar palett','Accessible palette builder','Skapa roller och verifierade färgpar, exportera CSS eller JSON.','Create roles and verified pairs, export CSS or JSON.','bygg-palett.svg'],
[19,'colour-converter','colour','colour','Konvertera färger','Colour converter','HEX, RGB och HSL med genomskinlighet.','HEX, RGB and HSL with alpha.','konvertera-farger.svg'],
[20,'colour-vision','colour','colour','Simulera färgseende','Colour-vision simulation','Simulera en palett eller en lokal bild med tydliga begränsningar.','Simulate a palette or local image with explicit limitations.','fargseende.svg'],
[21,'typography','colour','colour','Prova typografi','Typography preview','Justera storlek, radlängd och avstånd i din text.','Adjust size, line length and spacing in your text.','typografi.svg'],
[22,'accessibility-scan','website','website','Skanna tillgänglighet','Accessibility scan','Avgränsade automatiska tester med konkreta belägg.','Scoped automated checks with concrete evidence.','skanna.svg'],
[23,'heading-outline','website','website','Granska rubriker','Heading outline','Se sidans faktiska rubrikordning och sammanhang.','See actual heading order and context.','rubriker.svg'],
[24,'image-alternatives','website','website','Inventera bildtexter','Image alternatives','Se saknade och tomma alternativtexter utan att gissa bildens syfte.','Inspect missing and empty alternatives without guessing purpose.','bildtexter.svg'],
[25,'link-text','website','website','Granska länktexter','Link-text checker','Se namn, mål och språkliga varningsflaggor.','Inspect names, destinations and heuristic warnings.','lanktexter.svg'],
[26,'form-labels','website','website','Granska formulärfält','Form-label checker','Se etiketter och tillgängliga namn utan att skicka formulär.','Inspect labels and accessible names without submitting forms.','formularfalt.svg'],
[27,'page-metadata','website','website','Kontrollera sidmetadata','Page metadata','Titel, beskrivning, språk, canonical och viewport.','Title, description, language, canonical and viewport.','metadata.svg'],
[28,'page-readability','website','website','Läsbarhet på en sida','Page readability','Granska och redigera extraherad text innan analys.','Inspect and edit extracted text before analysis.','lasbarhet-sida.svg'],
[29,'broken-links','website','website','Kontrollera länkmål','Broken-link checker','Avgränsade kontroller skiljer fel från blockeringar och tidsgränser.','Bounded checks separate failures from blocking and timeouts.','lankmal.svg'],
[30,'text-spacing','documentation','document','Prova textavstånd och omflöde','Text spacing and reflow','En säker lokal förhandsvisning med konkreta kontrollfrågor.','A safe local preview with practical inspection prompts.','textavstand.svg'],
[31,'testing-checklist','documentation','document','Checklista för tillgänglighet','Accessibility testing checklist','Gör egna kontroller och exportera ditt underlag.','Perform your own checks and export evidence.','checklista.svg'],
[32,'accessibility-information','documentation','document','Utkast till tillgänglighetsinformation','Accessibility information draft','Skilj offentlig redogörelse från EAA-information och frivilliga utkast.','Distinguish public statements, EAA information and voluntary drafts.','tillganglighetsinformation.svg'],
]
export const TOOLS:ToolDefinition[]=entries.map(([id,slug,category,kind,sv,en,descriptionSv,descriptionEn,icon])=>({id,slug,icon,category,kind,title:{sv,en},description:{sv:descriptionSv,en:descriptionEn},dependency:kind==='website'?'worker':'browser',ready:true,testStatus:'verified'}))
export function findTool(slug:string){return TOOLS.find(tool=>tool.slug===slug)}
export const CATEGORIES:Record<ToolCategory,Record<ToolLocale,string>>={text:{sv:'Text och läsbarhet',en:'Text and readability'},colour:{sv:'Färg och typografi',en:'Colour and typography'},website:{sv:'Webbplatsens tillgänglighet',en:'Website accessibility'},documentation:{sv:'Egna kontroller och dokumentation',en:'Checks and documentation'}}
export function urlToolsAvailable(){return process.env.LEGIBLY_URL_TOOLS_ENABLED==='true'||!process.env.VERCEL}
export function availableTools(){return TOOLS.filter(tool=>tool.ready&&(tool.dependency!=='worker'||urlToolsAvailable()))}

/** The homepage is the canonical scanner; its original tool route remains usable. */
export function toolPath(slug: string) { return slug === 'accessibility-scan' ? '/' : `/tools/${slug}` }
