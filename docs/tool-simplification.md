# Tool simplification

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
