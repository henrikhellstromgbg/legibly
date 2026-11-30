# Code-review remediation

Scope: owner-supplied Claude findings1–12,30 November2026. Preserve incoming local CSS cleanup, logo SVG/#111/40px experiment and unrelated work. CLAUDE.md, next-env.d.ts and unrelated untracked files stay outside commits. No production release.

## Plan and behavior lock

1. Establish current baseline with ESLint, typecheck, UI guard, existing hosts/analytics/example tests, and rendered button/field/radio/layout fixtures. Check old findings against current source: card keys and mechanical nested wrappers may already be repaired.
2. Make semantic shadcn tokens the sole palette/radius source; keep any required legacy token names as aliases. Delete superseded literal colors and dead rules, preserving intentional customer-provided/example colours and reduced-motion behavior.
3. Put control sizes/appearances in primitive variants. Remove .legibly-button/.input from consumers and stop container CSS from restyling primitive descendants. Guard against reintroduction. Verify actual computed values/keyboard behavior after removing overrides.
4. Separate canonical ui primitives from product patterns/styles. Consolidate single-choice patterns and use Badge for severity; remove unused primitives only when imports prove no use.
5. Centralize host/email/locale routes without circular imports or weakening host and analytics validation. Rename opaque copy keys, use movable inline heading markers, and centralize colour examples without changing calculations.
6. Format changed product/pattern files after functional edits. Independently review the resulting changes and execute final lint/types/unit/build/copy/layout/accessibility/private-report/scan regression gates. Commit reviewable milestones; update docs/preview as authorized, never production.

## Classification and boundaries

- Duplicate palettes, descendant control overrides and primitive adapter classes: boundary/duplication issues; repair at the shared source.
- Unused CSS/components: delete only after usage inspection, including dynamic class names and pattern imports.
- Card keys/nesting: verify current implementation first; do not reapply stale fixes.
- URL/host validation, scanner isolation, partial-coverage checks and metadata/consent fail-safe behavior are grounded safety boundaries and must stay intact. This cleanup does not change scanner budgets or add fallback execution paths.
- Article/example values and engine constants are domain data, not UI styling. Preserve supported numerical outcomes and source citations.

## Evidence and completion

Baseline and final results will be recorded below. Existing browser fixtures lock geometry, single-choice keyboard state, consent and private-report behavior. Additional regression checks cover token/control boundaries and config/highlight/example contracts where missing.

## Implemented review findings

- **1–2:** The incoming source already had the four outer Card keys and no grid/meta-row Card nesting. ESLint confirmed those old reports were stale. A Button/asChild link migration introduced the same key placement issue in the website-tool tabs; the key now belongs to the outer Button.
- **3–4, 7:** `app/theme.css` owns the concrete semantic palette, radius and control dimensions. Existing `--lg-*` names alias it. Button variants/sizes, Input scale, Select sizing and Textarea editor sizing replace `.legibly-button`, `.input` and `.tool-input`. Removed obsolete control/container appearance overrides and duplicate palette values. Fixed two malformed CSS variables and the skip-link contrast during independent review. The only four remaining `!important` declarations enforce reduced motion globally. Captured palette previews intentionally retain data-driven colours.
- **5–6:** `components/ui` contains shadcn primitives. Product TSX/CSS compositions live in `components/patterns`; the guard audits both product and pattern code. Category and tool exclusive choices share SingleChoice. Report severity uses Badge. Removed unused native-select, separator, toggle-group and toggle; retained Select, Slider and Collapsible because product patterns use them.
- **8–10:** Public domains, contact email and localised guide/readability routes have one leaf configuration (`lib/site-config.ts`), re-exported by `lib/site.ts`. The leaf prevents analytics/host imports from forming a cycle. Language switching translates LIX/readability paths. No host validation or analytics consent bypass was added.
- **11–12:** Synthetic palette values live in `lib/colour-examples.ts`, tested against actual engines. Opaque array copy keys now describe their role. Heading highlights use movable bracket markers with safe React text rendering. Removed abandoned split-heading/email labels. Formatted changed TSX/config/catalogue files with Prettier without adding a dependency.
- **Other:** Stale incoming `CLAUDE.md` and generated `next-env.d.ts` are intentionally excluded from this delivery; unrelated owner files remain untouched. Preserved the supplied SVG/#111 logo experiment. ESLint now excludes generated `.omx` reports/traces, which contain bundled third-party JavaScript, while continuing to lint product source.

## Verification record

- Full unit suite: **341 passed, 9 opt-in skips, 0 failures** (350 total), including real Chrome/gateway fixtures and new configuration/example/heading/boundary regressions.
- Production build and TypeScript passed. Full ESLint and UI guard passed: **47 files, 0 violations**.
- Playwright: **34/34 passed**, both languages at 390×844 and 1280×800. Includes new immediate category-radio keyboard tests, aligned transform fields, bounded settings, button/footer semantics and all four colour-vision rows. The first run caught excessive colour-table cell padding; fixed the presentation without shrinking the 48px swatches or weakening assertions.
- Updated the existing screenshot gallery under `docs/tool-layout/screenshots` for review.
- Independent read-only review checked Card/key structure, shared controls and rendered desktop pages. No remaining blocking defect was reported after fixes.

Final copy, full tool/accessibility and private-report results are appended below after completion. No engine algorithms, production release, DNS, paid scanning or billing activation are part of this cleanup.

Final checks completed:
- Strict copy lint: **126 rendered states, 0 findings**.
- Complete tool browser suite: directory search/keyboard/axe, **56 text-tool cases**, bilingual duplicate undo/debounce/handoff, colour tools in four locale/viewport combinations (alpha, suggestions, matrix, copy, local images and sliders), documentation controls in four combinations and the deliberate demo fixture all passed.
- **128 public-tool page/viewport axe and overflow checks passed.** This is bounded automated evidence, not conformance certification.
- Private report at 390/1280: no axe findings; escaped evidence, capability preserved, GET-only refresh and captured contrast-tool callback; **0 scan POSTs**.
- Cookie lifecycle in both locales/two widths passed: reject, reopen, accept, persistence, no Google requests and no consent UI on private reports.
- After deleting obsolete native-summary styles, rebuilt production and repeated Playwright: **34/34 passed**. Final TypeScript, ESLint and diff whitespace checks passed. Full tool and copy checks used the preceding build; the subsequent CSS deletion affects only native summary elements that no longer exist in the product. Report/consent/layout checks used the final build.

No new dependency was installed in the project. The numeric engines, worker architecture, quotas, scan networking and release gates are unchanged. The preview smoke result and review URL follow in the final delivery record.

## Follow-up: homepage illustration cards and All tools

Removed the inherited registry Card padding/gap from the five illustration cards using a shared `layout="media"` option. Illustrations now meet the top border directly, while the copy retains its own content padding. Other Card layouts keep their default spacing. The centred All tools action now uses Button `size="control"`: 16px, weight700.

Verified the regression first against the old rendered button (failed at14px), then passed all four site-control browser cases (Swedish/English,390/1280), including all five illustration top offsets≤1px and zero illustration/content gap. Production build, ESLint and UI guard passed; local screenshot inspected. No engine or production change.
