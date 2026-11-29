# Complete toolkit implementation plan

Updated2026-11-29. Source brief: /Users/henrikhellstrom/Documents/Codex/2026-11-29/new-chat-5/legibly-codex-build-prompt.md. Additional scope includes hosting/domain preparation and bilingual editorial articles. Branch: feat/toolkit-launch. Existing source and unrelated local work are preserved. No production promotion/DNS cutover, live billing, paid service purchase, ad activation or outbound prospect messages without explicit authorisation.

## Current foundation

Integrated axe4.11.2/Puppeteer scanner, bounded same-site crawling, mobile/desktop reports, durable local monitoring queue/SQLite, accounts/domain verification/private history/shares, disabled Stripe adapters.100tests passed before this expansion. Current serverless scanner path fails closed because local SQLite and unrestricted browser execution are unsuitable for Vercel. This must be documented and bridged to a real isolated persistent worker, never silently weakened. Vercelproject/GitHub alreadyexist. Draft comparison was completed selectively; currentimplementation is ahead of supplieddraft.

Commercial validation and competitor research are NOT launch gates. Preserve operational safety, privacy, accurate claims and payment verification gates. Earlier launch-plan pilot gates are superseded by this instruction.

## Milestones

1. Shared catalogue, localisation/domain routing, consistent tool/page layout and memory-only text handoff. Registry owns route/category/availability/methodology/dependencies/test status. Public cards only for usable tools.
2. Text tools1–14: shared Unicode segmentation, grapheme counts, LIX and English formulas, quality heuristics, frequency, diff and safe reversible transformations. Explicit limits/debounce; no text in URLs/storage/analytics/network.
3. Colour tools15–21: shared CSSsubset/alpha/contrast library, verified suggestions/pairs/roles,exports, licensed local colour-vision simulation, typographypreview. Bounds on images; noremoteprocessing.
4. Website tools22–29: one bounded queued page scan captures heading/image/link/form/metadata/content inventories once. Dedicatedviewsreusecapturedreport; boundedbrokenlinkchecks validateeachhop. Tool30 is safe local textspacing/reflowpreview. Maintain isolatedworker/egress and partialscope evidence; safe approvedinteractionrecipes are later increment, never blindclicks.
5. Documentation tools31–32: exportable selfchecklist and scoped informationdraftinghelper; public-sector statement distinct fromprivateEAA/voluntaryinfo, no automaticcomplianceclaim. Primarysources.
6. Editorial: /guider on.se, /guides on.eu; lightweightlocalbilingualpublished/draftmodel, initial12topics +separatelyverifiedEAA article; engine-backedreproducibleexamples, contextualsources, relatedtools/articles, translatedcanonicals/hreflang,sitemap/robots/Article/BreadcrumbJSONLD. No fabricatedauthorcredentials/reviews/dates or minimumwordcounts. See docs/content-plan.md.
7. Launch infrastructure: existingGitHub/Vercel project, protectedpreview, actualDNSzonebeforestate, exactVerceldomainvalues, hostvalidatedlocale/redirects/cacheboundaries, preservedemail, externalworkerreadiness; docs/infrastructure-setup.md. No automaticproductioncutover. Missingpaid/runtimecredentials only blockdependentfeatures.
8. OptionalAPIadapters, disabledsponsorslot/privacy-consciousmetrics, discovery/distributionchecklist, test-modebillingpreparation. Researchcurrentproviderterms/language/retention/economics; nofakeclassifier/paidcalls. Do notlistunavailableintegrations.

## Completion matrix

Authoritative machine-readable registry: lib/tools.ts (added withsharedfoundation). IDs1–32 correspond tothebrief. Groupstatus starts pending and advances onlyafter realinput/output +tests/browsercheck. Completeallindependenttools ratherthan stopping atcounters/plan. Integration-dependent features remain unlisted untilconfiguredandtested.

| Group | Tools | Status | Dependency/test gate |
|---|---|---|---|
| Text |1–14| In progress |Unicode/knownformula/limits/safeHTML/diff/transformfixtures|
| Colour/typography |15–21| In progress |alpha/threshold/suggestions/palette/visionlicence/localimagebounds|
| Website |22–29| Existing scanner, inventories pending |realChromeinventoryfixtures, sharedreport, SSRF/redirect/private/queuequota|
| Reflow/docs |30–32| Pending |localpreview/checklistexport/legalcontextfixtures|
| Articles |12topics +EAA| In progress |primarysources, actualengineexamples, published-onlymetadata/links|
| Hosting |Vercel/.se/.eu| In progress |beforestate/preview/exactDNS, no prodcutover|
| AI/API extras |Optional| Unavailable untilconfigured |officialterms/credentials/explicitconsent/metering; no paidcalls|
| Billing |Paidmonitoring| Prepared, disabled |durableevents/provider-test-mode/hostedworker; no commercialvalidationgate|

## Validation and delivery

Use known-reference and independent boundary fixtures, real Chrome on app/toolpages, keyboard/focus/mobile/zoom/reducedmotion checks, fullTypeScript/lint/build. Test publicURLpipeline and failurestates. Recordexactlimits and remainingblockedservices. Commitcoherentmilestones onthisbranch, neverstageunrelatedCLAUDE.md/next-env.d.ts/research/draftfiles. Preparepreview andconcretedeploymentchecklist, not a productionrelease. Registry/contentmatricesmustnevercall scaffolding ormocks functional.
