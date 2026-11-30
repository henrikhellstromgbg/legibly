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
