# Tool UI trim — 2026-12-01

Scope: all 32 catalogue tools, including the scanner landing. Remove repeated instructional scaffolding and controls that do not help with the current task. Preserve calculations, scanner/queue/network boundaries, evidence, labels, error handling, real settings and memory-only handoff. No new dependencies or expanders.

1. Lock algorithms with existing text, colour and documentation tests and use existing example/interaction browser runners. Add rendered regression assertions for stripped introductory/method UI and meaningful language/settings choices.
2. Remove shared tool-page subtitles that repeat titles and field labels; keep descriptions in metadata and tool-directory cards. Keep one related-guide list for detailed explanations.
3. Text: remove generic how-we-count sections, the second example button, source-format echo and redundant safety captions. Keep actual format/options. Restrict explicit language choice to tools whose output depends materially on it (segmentation, analysis, comparison and locale-aware sorting); use existing automatic/inherited locale elsewhere. Independent review confirmed Turkish casing/deduplication also require a choice: keep it as one intrinsic-width control, with detection reset inside its menu instead of a separate button. Preserve formula/model limitations next to actual results and existing guide links.
4. Colour/site/documentation: remove generic method scaffolding and repeated instructions; retain compact result-specific limitations, uncertainty, source references and errors. Keep actual interaction recipes and mandatory information needed for manual checklist tests or legal draft use.
5. Delete newly unused wrappers/imports/CSS. Adapt tests to verify the new presentation contract without weakening result/interaction assertions. Validate all tool slugs in Swedish/English, desktop/mobile, plus typecheck, lint, build and UI guard.

Fallback inventory: existing text language/segmentation and colour parsing compatibility paths remain unchanged; no masking fallback or engine bypass is introduced. Existing explicit error/loading/truncation states stay visible. Plan author: root; independent review is separate from implementation.

Stop condition: all 32 slugs reviewed, redundant UI removed at shared boundaries, functional matrices passing, limitations recorded and a reviewable commit/preview prepared. Production release is separate from this UI cleanup.


## Completed inventory

| Tool slugs | Removed or simplified | Preserved |
| --- | --- | --- |
| word-counter, character-counter, reading-time, speaking-time, lix, readability, text-quality, frequency, compare | Repeated subtitle/method prose; generic character-limit gauges; split phrase-length controls | Actual counts, pace, evidence/diffs, source guides and result-specific model cautions |
| case-converter, text-cleaner, duplicate-lines, line-sorter, plain-text | Repeated intro/method panels, extra uppercase-example button, format echo; language UI only where it changes output | Modes, cleaning/line options, readonly output, copy/download and optional memory retention; compact locale choice for casing, deduplication and sorting |
| contrast, contrast-fixer, palette-checker, palette-builder, colour-converter, colour-vision, typography | Generic calculation/tutorial sections, duplicate bold control and CSS preview, copy instructions | Thresholds, weight, pair matrices, simulation evidence, image controls, exports, meaningful scope notes and primary sources |
| accessibility-scan, heading-outline, image-alternatives, link-text, form-labels, page-metadata, page-readability, broken-links | Generic shared five-point tutorial and click-to-fetch/stale prose | Scanner, captured metadata/evidence, errors, conditional limitations and result-only scope/expiry notice |
| text-spacing, testing-checklist, accessibility-information | Technical measurement prose, repeated per-check summaries/evidence prompts and duplicate template wizard | Useful preview controls, one safe procedure per check, status/notes/exports, primary template choices, validation and draft/legal limitations |

English checklist procedures were shortened without removing keyboard/screen-reader actions, approved-test-environment restrictions or rule thresholds. The colour-image failure now provides a direct next step instead of pointing at the removed method section. Dead method helpers, summary data, CSS and unused group props were deleted. No dependencies were added.

Independent review found a locale-control regression in the first draft; it was corrected before release. Browser fixtures now prove Turkish casing and deduplication alongside the compact picker. Existing language/parse fail-safe paths are unchanged.


## Verification

- Fresh production build, TypeScript, ESLint and UI boundary guard passed (49 product files, zero violations).
- Full unit suite: 348 passed, nine opt-in integration checks skipped. No engine tests were weakened.
- Browser layout/interaction matrix: 58 scenarios, including every catalogue slug in both locales at 390/1280px, compact-language keyboard/ARIA cases and Turkish casing/deduplication regressions. Screenshot gallery refreshed under docs/tool-layout/screenshots.
- Text-tool functional matrix: 56 cases passed. Colour tools passed four locale/viewport combinations, including invalid local-image feedback; documentation tools passed all four combinations for preview controls, checklist status/reset and statement validation/draft freshness.
- Final strict copy audit: 92 rendered states, zero findings. Final public-tool axe/overflow sweep: 128 cases, zero violations/overflow. These are bounded automated checks, not accessibility certification.
- Private report fixture passed at both widths with escaped evidence, capability preservation and no new scan POST. All four website-tab fixtures passed, including captured-report reuse and no customer target in document URLs.
- Independent source review confirmed retained scope/legal/heuristic notes and real controls; dead helper data/props identified in review were deleted.

No new runtime service, database migration, secret, billing activation or production deployment is part of this change. Existing unrelated work (CLAUDE.md, generated next-env.d.ts and unrelated untracked notes/research) remains untouched.
