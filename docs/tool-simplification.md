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
