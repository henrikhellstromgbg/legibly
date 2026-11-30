# Article source checks

Checked on 2026-11-29 while authoring this set. This is a source/implementation check, not an expert review or a claim that Henrik personally checked the articles. No unknown author credentials or publication dates were added. All26 entries initially remain drafts with pending publication verification; the parent integration owns publishing only after route/example checks.

## Readability and segmentation

- Språkbanken Text, https://spraakbanken.gu.se/analyser/sbx-swe-readability-sparv-lix: retrieved the analysis description and Björnsson1968 reference. Verified formula O/M +100L/O, longword strictly more than6letters. No universalcomprehension threshold or inventedgradeband was adopted.
- ECMA-402 Intl.Segmenter, https://tc39.es/ecma402/#sec-intl.segmenter, and Unicode UAX29, https://www.unicode.org/reports/tr29/: retrieved. Supports documenting wordlike language segments and grapheme/codepoint distinctions; no claim everyimplementationusesidenticalboundaries.
- Isof, https://www.isof.se/svenska-spraket/klarsprak/lar-dig-mer-om-klarsprak/vad-ar-klarsprak: retrieved currentpage (updated1July2026). Readerpurpose and finding/understanding/usinginformation are broader than a readabilitynumber.
- Flesch1948 citation verified through NLM's official eSummary API for PMID18867058; the ordinary PubMedpage exposed only a minimal shell to the retrievaltool. The English article does not claim a pronunciationdictionary or calibratedindividualgrade: it uses the actual English engine's estimates with explicitlimitations. Formulacoefficients belong to the shared engine's reference tests, not handcopied articlevalues.

## Contrast and evaluation

Retrieved current W3C sources:

- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html — AAtext4.5:1, large3:1, large18pt/14ptbold, exceptions; unroundedcomparison.
- https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html — AAAtext7:1/large4.5:1, correspondingexceptions.
- https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html — necessaryidentifyingcomponent/state/graphicinformation,3:1adjacent, exceptions; not everydecorativeborder.
- https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html — colour mustnot be the solevisualmeans of conveyingcertaininformation.
- https://www.w3.org/WAI/test-evaluate/preliminary/ — initialchecks explicitlynotdefinitive; newer EasyChecksdraft islinked byWAI, notrepresented here as a completedfullassessment.
- https://www.w3.org/WAI/test-evaluate/ and https://www.w3.org/WAI/test-evaluate/conformance/wcag-em/ — scope/representativesample/completeprocess distinctions, not a universaldetectionpercentage.
- https://www.w3.org/WAI/tutorials/images/ and https://www.w3.org/WAI/tutorials/forms/labels/ — context foralttext andlabelling, not automaticjudgment of contentquality.

## WCAG and legal status

- W3C https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/:5October2023Recommendation,9additionalcriteria acrossA/AA/AAA, removalof4.1.1Parsing.
- Commission https://digital-strategy.ec.europa.eu/en/policies/web-accessibility-directive-standards-and-harmonisation: currentpage reported lastupdate23November2026. It identifies EN301549v3.2.1 asWADharmonisedreference and explicitlydistinguishespublicationfromOfficialJournalcitation. This is an observation of thatofficialpage, not an assumptionthat thesamepresumptionapplies under everydirective.
- AccessibleEU https://accessible-eu-centre.ec.europa.eu/content-corner/news/european-accessibility-standard-en-301-549-has-been-updated-2026-09-07_en and ETSI https://www.etsi.org/newsroom/press-releases/etsi-advances-digital-accessibility-across-europe-with-two-standards/: retrieved2026publicationupdates. v4.1.1 publication/adoptionofWCAG2.2 isnot treatedasautomaticlegalharmonisation. Thearticle directslegalassessments to thecurrentapplicablecitation.
- PTS https://pts.se/digital-inkludering/lagen-om-vissa-produkters-och-tjansters-tillganglighet and Riksdagen SFS2023:254 https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2023254-om-vissa-produkters-och-tjansters_sfs-2023-254/: retrieved. Theconsolidatedstatute displays amendments throughSFS2026:1026. Checked§2definition/e-commerce/microenterprise,§4specifiedconsumerservices,§9relevantharmonisedreferences,§10serviceexemption andcommencement/transitions. Used theexactstatutoryfinancialAND/ORconditions, not a simplifiedoverviewthreshold.
- EuropeanCommission scope https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en: retrieved. DirectEUR-LexHTMLwasbot-challenged, so itisnotclaimed to havebeenfullyretrieved. Nationalprecision is grounded in theactualconsolidatedSwedishstatute. No business-specificlegalverdict is provided.

## AI detection limitations

- GPTZero https://support.gptzero.me/articles/1787085022-what-are-the-limitations-of-gptzeros-ai-classifier: retrievedcurrentproviderlimitations (pageupdatedapproximatelyonemonthbeforecheck). Falsepositive/negativeexamples, length/trainingdomain/Englishprosequalification andeditedtextlimitations. No numericalaccuracy/Swedishperformanceclaim.
- Weber-Wulff etal2023 https://link.springer.com/article/10.1007/s40979-023-00146-z: retrievedoriginalopenaccessstudy. Articleexplicitlydatesit2023 anddoesnotpresenthistoricalsystemsasabenchmarkofeverycurrentmodel. No inventedpercentagesorprobabilityinterpretation.

## Example integrity

content/articles.ts exports original ARTICLE_EXAMPLE_INPUTS and7stableexampleblockIDs. content/articles.test.ts checks26entries, translation/slug/relatedtool/source/anchor/tableintegrity, draftpublicationgates, legalqualifiers andactualenginecalculations. Referencefacts includeLIX9words/2sentences/2longwords;120wordpaceexamples;5word/26graphemecountsample; unrounded#777777failure/#767676passagainstwhite; sixpairsin4colourpalette. EnglisheditingusesitsownEnglishinput/Flesch estimates. All examples are marked synthetic or original, nevercustomerresults.

Run `node --test content/articles.test.ts`. Include this path in repositoryCI: the inherited `npm test` pattern was lib/*.test.ts when this contentlane started.


## Flesch guide — 30 November 2026

Directly retrieved Microsoft’s [readability documentation](https://support.microsoft.com/en-us/office/get-your-document-s-readability-and-level-statistics-85b4969e-e80a-4777-8dd3-f7fc3c8b3fd2). Confirmed Reading Ease coefficients 206.835, −1.015 × words/sentences and −84.6 × syllables/words, and Grade Level coefficients 0.39, 11.8 and −15.59. Confirmed Grade Level refers to U.S. school grades, not age or Swedish/UK school years. The guide does not adopt Microsoft’s general score targets as universal requirements or promise comprehension.

Inspected `englishReadability`, `readabilityFromCounts` and `estimateSyllables` in `lib/text.ts`: English segmentation, heuristic syllables, raw/unclamped outputs and null for empty counts. Independently checked the original sample’s word/syllable list (10/2/14), deriving Reading Ease 83.32 and Grade Level 2.88. The live example is generated by that engine; tests lock the independent counts/results. The short passage illustrates arithmetic only.

## Tool interpretation and character guides, 30 November 2026

Direct source checks for the owner’s tool-simplification brief: Språkbanken’s LIX formula remains unchanged. A live synthetic result on lix.se showed its approximate five-band table (<30,30–40,40–50,50–60,>60), which differs from the owner-requested six bands. The tool and guide therefore share a clearly labelled Legibly orientation scale with illustrative text types; the six-band table is not attributed to lix.se/Björnsson and exact cutoffs enter the next band.

[Ohio State’s teaching scale](https://ogg.osu.edu/media/documents/health_lit/HO_Flesch_Reading_Ease_Scale.html) confirms the requested Reading Ease interpretation bands. [Microsoft](https://support.microsoft.com/en-us/office/get-your-document-s-readability-and-level-statistics-85b4969e-e80a-4777-8dd3-f7fc3c8b3fd2) confirms formulas and the U.S. school-grade scale. [Orange Unified’s enrollment chart](https://www.orangeusd.org/enrollment/age-chart) confirms eighth grade normally corresponds to ages13–14; the tool states school context only, never inferred reading age, and does not extrapolate ages outside school grades.

[Twilio’s SMS encoding table](https://www.twilio.com/docs/glossary/what-sms-character-limit) confirms160 GSM-7 characters versus70 for UCS-2 single messages. The character guides are labelled approximate; methods state encoding affects SMS length and search-title/description display is not a fixed character limit. No engine counting rules were changed.
