# Tool simplification

Status: all six phases and the subsequent layout/cookie/content refinements are implemented and locally verified. Production remains unchanged.

Owner brief: `legibly-verktyg-codex-prompt.md`, received 30 November 2026. Plan recorded before edits in draft PR1. Preserve routes, formulas, scanner isolation, private inputs and unrelated local work. Six reviewable phase commits; no production promotion.

## Phase 1: bugs and fast fixes

All 32 tools now have real decorative icons, and missing icons yield an empty hidden surface. The clear-text action says Töm. Sorting drops blank lines by default. Uppercase paragraph conversion preserves the brief’s common acronyms and acronyms observed in mixed-case paragraphs, while lowering ordinary uppercase words. Regression tests cover both cases.

Colour calculations update after150ms without calculation buttons, with explicit bounded image processing retained. Ratios display one locale-aware decimal while decisions still use raw values. Swedish report inventory says Testmotor. A missing inventory shows an error and a retry that uses the captured URL, preserving the distinction between unavailable content and an empty result.

Fresh W3 WAI local and protected-preview scans both captured19headings. The preview correctly reported partial resource coverage. The earlier missing-inventory failure was not reproduced on current runtime, so no speculative scanner-engine change was made. Inventory preservation through checkpoint/JSON now has regression coverage.

Validation:296 unit tests passed,4 opt-in cases skipped; full ESLint and production build passed. Colour browser checks passed Swedish/English at390px, including live/invalid states and the rounded4.5 failure boundary. Explicit missing-inventory retry browser fixture runs separately against the rebuilt local server. A full-suite check also found the prior Flesch guide missing from the fixed aggregate event allowlist; its public stable article ID is now included, with privacy filtering unchanged.

## Remaining phases

2. Report-only copy lint and baseline.
3. Shared text input/result frame and scoped methods.
4. Individual tools, catalogue and shared page-review tabs.
5. Tool-specific examples and noindex demo.
6. Strict copy lint, CI, integrated browser review and protected preview.

## Phase 2: rendered copy lint

`npm run lint:copy` now reads the actual Swedish/English tool pages in Chrome using the same `lix` and `englishReadability` engines as the product. Readability considers prose strings with at least six words; short labels still receive jargon checks. It checks40 help words,20 words per sentence, visible jargon and prose dashes. Closed methods, input values, code, navigation and related-article lists are excluded. The tool submits no scan forms and accepts local origins only. It starts a dedicated built-app server by default, or uses `COPY_LINT_ORIGIN` for an existing review server. Chrome must be installed.

Baseline:92 initial/example page states audited,90 need changes. Full per-page metrics and offending examples are preserved in `reports/copy-lint-before.md` and `.json`. Report-only mode exits successfully for copy findings; loading/browser failures still fail. `--strict` is prepared for phase6. These scores measure rendered product prose, not the supplied text or customer report evidence, and are not quality certification.

## Phase 3: shared text frame

Text tools now put input and results before controls, privacy/settings and closed per-tool methods. Transform tools use two columns from900px and stack on mobile. Copy/download and continuing with the result replace the old apply-preview pattern. A10-second inline notice offers undo. Retained text and explicit cross-tool handoffs stay in memory, never storage or URLs.

A tested conservative Swedish/English detector supports automatic language selection where appropriate, with explicit valid-language-code overrides. LIX always uses Swedish and Flesch English. A likely wrong-language notice transfers the text through memory. Other tools keep locale-aware operations without a repeated language picker. Near-limit help appears at90percent; methods explain the retained UTF-16 bound.

Validation:300 unit tests passed,4 opt-in skips; full lint and production build passed. The updated browser fixture passed both languages,390/1280px transform layout, input preservation, copy actions/continue/undo, option changes, scoped closed methods and memory-only language transfer. No numerical engine or example changes were made in this phase.

## Phase 4: individual tools and shared website review

The catalogue has one short intro, search and five keyboard-operable filter buttons; no embedded contrast demo or fallback prose. Each existing route retains its own title/metadata. Every tool uses concise Swedish/English names and descriptions. The two supplied-icon gaps now use matching original SVGs.

All14 text tools have tailored results and controls: large counts, character guides, one duration with pace choices, shared LIX/Flesch interpretation, grouped style findings, frequency bars, comparison columns, case modes, cleaning summaries, duplicate removal evidence, optional deduplication during sorting and safe HTML/Markdown extraction with list markers/optional link addresses. LIX guides render the same display configuration. The requested six LIX bands are explicitly Legibly’s rough scale with illustrative text types, not the different five-band lix.se classification. Raw scores and the existing style rules are unchanged. The existing style engine does not identify spaces before commas; no finding was fabricated.

Colour tools share contrast/suggestion controls, retain150ms updates and raw threshold decisions, add alpha-preserving pickers and closed advanced settings, palette matrix/filter, localized roles, per-format copy and type sliders. Local image processing remains explicit and bounded. Documentation tools have short spacing status, checklist progress, native document-type cards and a two-question chooser, with the existing regulatory validation/export safeguards retained.

The seven website routes share a report automatically in memory. Switching views starts no scan. The24-hour link lifetime is stated; full-scan handoff uses memory and plain `/`, never the customer address in a public query. During a pending scan, route tabs wait rather than abandon polling. A new scan clears old results, empty extracted text stays empty, and unmarked form fields are not claimed optional.

Validation:307 unit tests passed,7 opt-in cases skipped; full lint/build passed. Local browser suites passed all14texttools×2languages×2widths (56cases), including results visible below800px on desktop, native text input, score bands, options and inert extraction. Separate matrices passed32icons/filter/search/keyboard, all7website tabs with no extra scans, queued/failed scans without old-cache revival, empty private reports, colour/PNG actions and all3documentation tools. Existing private report/scan journey fixtures passed: no Google requests, fragment-only capabilities, inert evidence, refresh read-only and explicit rescan only. Directory, documentation and private report axe checks had zero tested violations. This is not a whole-site conformance claim.

Independent code-reviewer verdict APPROVE and architecture verdict CLEAR after three material UI/data issues were fixed with regressions: cached empty-report mixing, unsupported optional-field inference and stale duplicate-result transfer. No production deployment or backend-platform change.

## Phase 5: tool-specific examples

The14 text tools receive their own Swedish/English synthetic examples from a tested local catalogue. The original Swedish LIX inputs independently reproduce70.45238 and38; reading examples have324/344words and speaking123/130words. The case tool includes a second all-caps sample. Duplicate input has8rows,3duplicates and1blank removal; the first original sam line’s trailing space is retained by design. Examples do not alter engines to manufacture findings.

`/exempel/demosida` is an inert, explicitly labelled fixture with deliberately missing alt/label, heading skip, ambiguous links, broken link, missing description and the same Swedish LIX passage. It is noindex, has no canonical/hreflang and is not included in sitemaps. The URL tools fill the example address without scanning automatically. Protected previews and localhost cannot be scanned as public customer targets; the UI states the demo needs public publication there. No production fixture is published or scanner isolation bypassed.

Phase5 validation:315 unit tests passed,8 opt-in skips; lint/build passed. The56-case text matrix and duplicate flow passed with the new examples, including70.5→38,98/104-second reading and57/60-second speaking estimates, uppercase handling and8→4list cleaning. Colour defaults passed all4views, with actual mixed contrast outcomes and black text on green. Local demo200/noindex/no description/no canonical, missing label/alt evidence, broken404 and actual LIX70.5 were verified in both languages using the inspection engine and axe. The example button was proven fill-only with zero scan POSTs. The demo remains absent from both sitemaps.

## Phase 6: enforced copy checks and CI

`npm run lint:copy` is now strict and included in `.github/workflows/quality.yml` after tests/lint/build. The final core audit covers114initial/example/settings states across both languages with0findings, versus90of92baseline states. Selected option labels, legends and captions are included. Genuine user previews/evidence and closed methods are excluded; a browser fixture exercises the exact collector to prevent those exclusions from hiding product copy. The managed audit uses a free OS-assigned loopback port and fails on unexpected child exit, so an old local server cannot provide a false pass. An explicit `COPY_LINT_ORIGIN` remains available for an intentionally selected review server.

| Page | Measure | Before | After | Help words before → after |
|---|---|---:|---:|---:|
| sv word counter | LIX |31.8|29.6|83 →7|
| sv duplicate lines | LIX |30.7|22.7|150 →18|
| sv broken links | LIX |40.6|23.1|51 →23|
| en page metadata | Flesch |63.5|92.2|53 →25|

Reports remain in `reports/copy-lint-before.*` and `reports/copy-lint.*`. The final collector audits more states/semantic fields than the baseline; these are scoped UI-copy checks, not a census of every possible customer result/error. No thresholds were loosened. Local315unit tests, lint and production build pass. Independent final code review APPROVE and architecture CLEAR after the collector fixes.

A broader tool accessibility sweep exposed the deliberately low-contrast colour sample as text. It is now a visual colour graphic, with the actual ratio and pass/fail result retained as ordinary readable text. The low-contrast customer pair is still reported as failing. The tool footer no longer repeats the methods disclaimer. Full-surface verification and the owner’s subsequent layout refinement below remain to be completed before the final preview is recorded.

## Follow-up: transform layout and simultaneous colour vision

New owner scope: rebuild the five transformation layouts with aligned label/input/result columns, a shared toolbar, contextual settings and empty-state actions; capitalise every nonempty line in sentence case. Colour vision must show all3simulations together and add evidence-linked OKLab pair-distance warnings. Preserve other algorithms. Add the requested Playwright alignment regression and48screenshots (6tools×2states×2widths×2languages) with PR evidence. This follow-up does not authorise production deployment.

## Final follow-up evidence

The five transform tools now use shared label/textarea rows, a32px column gap, tinted readonly output and independent below-field controls. No result card drives the input column’s height. The toolbar spans both columns; mode controls follow it. Desktop settings stay open, mobile settings start closed, retention is last, fields are bounded and empty output actions/links are inactive/absent. Real line summaries use the requested colon and Intl.PluralRules. Sentence case capitalises each nonempty line, with the supplied multi-line example and Unicode/CRLF cases tested.

Colour vision shows all four rows together. The new bounded OKLab heuristic uses normal distance>=0.20 and simulated distance<0.15; source coefficients and independent primary-colour tests are recorded in `lib/colour-distinction.ts`. The existing Brettel matrices and image limits are untouched. Computed default red/green values are0.305890normal,0.124907protan,0.067994deutan; they were not adjusted to match the requested approximate0.13deutan example. All four rows fit in1280×800, with48px swatches.

Final local evidence:322default unit tests passed,9 opt-in cases skipped in that default run; full ESLint, TypeScript and production build passed. Playwright28/28passed, enforcing textarea tops/heights within2px,32px gap, tint, no left-column hole, single-row actions, field bounds, mobile order and desktop colour-row visibility. All14texttools×2locales×2widths and the duplicate transfer/undo flow passed. The broad sweep passed128page/viewport axe+overflow checks. The strictly enforced copy report now covers124states with0findings. The collector retains its visible-child anchor for display:contents result sections.

The user’s three self-referential boilerplate examples were removed from the global footer, guide index and source-list ending, in Swedish and English. Preview consent UI now appears on public pages even while tracking remains disabled; it honours reject/reopen/accept and remembered preferences. A separate4-view browser fixture proved zero Google requests even after preview acceptance, and no consent UI/tracker on reports, dashboard, demo or APIs. Production analytics conditions and cookie semantics are unchanged. Local preview UI can be tested with `LEGIBLY_PREVIEW_CONSENT_UI=true`; Vercel preview enables the UI automatically.

See `docs/tool-layout/README.md` for56real screenshots (48tool-state views,4directory views,4consent views). The new Playwright dependency is development-only and was explicitly requested for the alignment regression. The core CI run passed on GitHub; the final follow-up CI/deployment result is recorded with the review preview. Independent source reviews returned APPROVE/CLEAR for the layout/warning and consent boundaries. No production release, plan purchase, live payment activation or email was performed.

## Shared UI and brand follow-up

Owner requested compact consent, black acceptance, supplied logo/favicon, an updated transparent icon, shadcn/ui across the product and OG images. Implementation and checks are in `docs/shadcn-migration.md`. Local component sources preserve existing tool/scanner behavior and styles. Updated screenshots show the supplied header logo and compact cookie notice. Public Swedish/English sharing cards are explicit page metadata, excluded from private routes. Production remains unchanged; the protected review preview follows the commit.

Latest protected review deployment: https://legibly-md5qwn1jq-henrikhellstromgbgs-projects.vercel.app (`465e888`, Vercel `dpl_3gQQe7tJSTwmyiYNHZi5Fzi9vCw1`). Swedish/English hosted OG/canonical/icon/logo/consent/private-route smoke passed. PR1 now includes all56screenshots and both social cards. See `docs/shadcn-migration.md` for current verification and the Node25 standalone browser-runner cleanup limitation. The earlier layout commit's GitHub CI passed; the current implementation CI is linked in the migration record. Documentation-only recording does not require a new preview artifact.

## Actual shadcn and local scanner recovery

The owner rejected the earlier compatibility-only migration. It has been replaced with actual official shadcn/Radix controls, no unstyled escape hatch, central presentation and i18n catalogs. See docs/component-library-plan.md for the exact final owner refinements and fresh32Playwright/128axe/331unit/126copy-state evidence. Scope/link-lifetime notes are now at the report bottom, and the local worker has been refreshed with bounded partial scanning. See docs/scanner-runtime.md. These changes do not constitute a production release.


Current verified preview: https://legibly-r7iuqyeqa-henrikhellstromgbgs-projects.vercel.app (e2f57b3). Code CI passed. Actual hosted Sandbox scan and private-report rendering now pass as recorded in docs/scanner-runtime.md; the earlier unverified-hosted limitation is resolved for this one bounded desktop test. Production is not changed.
