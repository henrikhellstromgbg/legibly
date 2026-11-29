# Editorial implementation and verification plan

Updated2026-11-29. This extends docs/implementation-plan.md and supersedes old “salesvalidationbeforebuilding” gates. Allarticles are useful server-renderedcontent, not AEO promises. No competitorcopying, fakeexpertreview, generatedcustomerstories or inventedpublicationdates.

## Model and routes

StableID +locale +localisedslug +title/description +category +publication/substantiveupdateISOdate only when actuallypublished/updated +draft/publishedstate +sources +relatedtoolIDs/articleIDs +translationID +explicitauthorship/reviewonlyifknown +article-specificexamples. Localcontent/type-safe data, noCMSdependency. /guider[/slug] Swedish; /guides[/slug] English. Unknownlocalehost rejected. Private/previews/drafts noindex. Reciprocalhreflang onlyforpublishedrealtranslations, selfcanonicalcorrectpath, sitemap onlycanonicalpublishedentries. Article/BreadcrumbJSONLD matchesvisiblemetadata; no FAQ/HowTo autopublishing or fake ratings.

| ID | Intent | Main related tools | Primary evidence | State |
|---|---|---|---|---|
| lix-meaning |WhatLIXmeans, notcalculatorintent|lix|Björnsson/LIX authoritativeformula; language/contextlimits|Draft untilengineexamplesverified|
| calculate-lix |WorkedreproducibleSwedishexample|lix,word-counter|ActualIntlsegmentation +LIXimplementation|Draft untilengineexamplesverified|
| improve-readability |Before/after editing procedure|lix,readability,text-quality|ActualLIX/Flesch outputs; no lowerisalwaysbetter|Draft untilengineexamplesverified|
| counting-rules |Whycounts differ|word-counter,character-counter|Intl.Segmenter/Unicode +actualfixtures|Draft untilengineexamplesverified|
| reading-speaking-time |Adjustablepaceestimate|reading-time,speaking-time|words/wpm assumptions; no researchpaceclaim|Draft untilengineexamplesverified|
| contrast-requirements |Explain actualrequirements/exceptions|contrast|W3C1.4.3/1.4.6/1.4.11|Draft untilsource/examplesverified|
| fix-contrast |Verifiedbrandcolouralternatives|contrast-fixer,contrast|Actualcolourengine, W3C; coloursettingsonlyURLshare|Draft untilengineexamplesverified|
| palette-contrast |Pairwiseusagepracticalguide|palette-checker,palette-builder|Actualpairmatrix, UIroles/states|Draft untilengineexamplesverified|
| automated-scan-scope |Capabilities/limits|accessibility-scan,heading-outline|Actualenginescope; WAI EasyChecks|Draft untilsource/examplesverified|
| check-accessibility |Concreteguidedworkflow|accessibility-scan,testing-checklist|WAI EasyChecks/WCAG-EM distinctions|Draft untilsource/examplesverified|
| wcag-versions |Technicalrecommendationsvslegalstandards|accessibility-scan,testing-checklist|CurrentW3C +officialEUharmonisationstatus|Draft untilcurrentstatusverified|
| ai-authorship |Estimatescannotproveauthor|text-quality|Providerlimitations +independentresearch|Draft untilsourcesverified|
| eaa-scope |Specifiedproducts/consumerservices/exemptions|accessibility-information|PTS/SFS2023:254/EUdirective, previouslyverified29Nov2026|Draft untilwordingrechecked|

## Editorial rules

Directanswerfirst withqualificationscloseby. Descriptiveheads +stableanchors. Originalclearlylabelledexamples, semanticcode/tables/formulas and practicalprocedures. Sourcesnexttorelevantclaims. Onecolumn, minimalnav, oneusefulnextstep, noartificialwordminimum. EnglishLIXarticles explicitlydiscussSwedishtext/examples; Englishreadingformulas neverappliedtoSwedishsilently. Numericalcontentmustbeimportedfrom/testedagainstsharedtoolengines, withreferenceexpectedvalues topreventdrift. No inventedauthor/reviewercredentials orretroactivedates; drafts havenopublicationdate untilpublishedinthiswork.

## Measurement and discovery

PrepareSearchConsole/Bingverification byprovidedtokensonly, notinventedvalues. Toolopens/success/error/article-to-toolvisits/interestaggregateopt-infirstpartydata; neverrawtext/fullcustomerURLs/screenshots. Citations, referrals andconversionsareseparatemetrics. Exploratoryanswerchecks recordprompt/date/engine/observedsources, notvisibilitymarketshare. Preservecrawlertrainingpreferences; searchaccess doesnotrequirealltrainingbots. No llms.txt/FAQmarkup trick, no hiddenanswers, no recurringpaidresearchjobs. Tregresearchonlyaftercheckingendpointprice +existingauthorisedbudget; absentbudgetcontinueimplementationandrecorddeferredresearch.
