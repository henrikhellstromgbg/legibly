# Complete component-library migration

Owner scope,30 November2026: use actual shadcn/ui rather than unstyled native adapters; reusable product patterns and static presentation belong in the component library; UI copy belongs in locale catalogs. Single-choice modes use actual radios. Preserve engines, captured reports, browser-only text/colour processing, privacy and network boundaries.

## Cleanup plan

1. Replace adapter primitives with official current new-york-v4 shadcn sources and existing Radix stack. No unstyled escape hatch. Document deliberate small accessibility/semantic adaptations.
2. Move feature-specific repeated forms/layout/preview/disclosure patterns into components/patterns; keep canonical shadcn primitives in components/ui. Feature implementations supply data and callbacks. Keep literal CSS values in shared styles/tokens; dynamic captured colour, scale and typography values are data applied only inside library renderers.
3. Centralise existing Swedish/English labels and method copy without rewriting claims. Move single-language account copy and local bilingual dictionaries to i18n modules. Resource limits, identifiers, URLs, formulas/engine constants remain in their appropriate data/engine modules.
4. Preserve regressions with existing engine/browser fixtures. Update DOM selectors to actual ARIA radio/checkbox/combobox/slider/collapsible semantics; do not weaken expected outputs, private access or scan request assertions.
5. Fix global reset/theme conflicts before visual review: semantic Tailwind theme must compile with its import; base reset and generic link colour belong in base layer, allowing component utilities to apply. Internal radio/checkbox visuals stay16px with a44px label target.
6. Enforce product/library boundaries in CI: no raw control/table/disclosure JSX, inline style props or unstyled variants in product implementations. Intentional inaccessible demo is an explicit fixture exclusion. Library dynamic-data styles are allowed.
7. Run typecheck, lint, unit tests, build, meaningful browser controls/layout/accessibility and captured scanner regressions. Review independently and commit only verified changes. Keep local dev on3080 and protected preview; no production publish/merge.

## Accumulated owner refinements

Remove home pricing block and pricing navigation; remove illustrative sample scan; remove repeated browser-processing caption; centre a true All tools button under the three tool cards. Only clickable cards receive subtle shared shadow and lighter border. Footer Cookie settings follows existing links and matches their final non-underlined muted styling. Remove preview text and Next dev indicator without enabling tracking. Remove toolbar language/change widget, retaining explicit language control under closed settings. Current scope supersedes earlier underlined/black footer request.

## Verification

Pending final integrated evidence; lane checks and final outcomes will be recorded here. This document is a plan and does not assert the full migration is already verified.

Actual implementation: current official new-york-v4 sources (including Radix RadioGroup, Checkbox, Select, Slider, Accordion, Collapsible and count-aware Progress) replace the former unstyled adapters. `radix-ui` is the only new runtime dependency. Product TSX now composes library controls, reusable presentation and locale catalogs. A new AST-based `lint:ui` checks40productfiles for raw controls/tables/disclosures, inline style props, unstyled variants and inline bilingual prose. The deliberately inaccessible demo is the sole fixture exclusion; ordinary semantic HTML remains appropriate for editorial content.

The initial migration exposed genuine legacy-CSS conflicts: generic reset suppressed utility padding, generic anchor colour hid blue-button labels, and button selectors distorted radio indicators. Reset/link defaults now live in the base layer, semantic theme aliases compile with Tailwind's main import, and role-specific controls retain their own dimensions. Report filters and all single-choice modes use checked radio semantics. Card rendering uses the library's semantic asChild composition; only clickable cards receive the requested subtle shadow. Canonical source adaptations are documented in components/ui/README.md.

## Final local evidence

- Production build, TypeScript, full ESLint and UI boundary guard pass (40product TSX files;0violations).
- Full unit command:331passed,9opt-in skips,0failures. Scanner-specific batch:30passed, including10real Chrome/gateway fixtures.
- Playwright:32/32passed. Includes aligned transform fields, desktop/mobile settings, simultaneous vision views, and new regressions for visible padded button text, radio shape/keyboard behavior, footer placement/style, bounded pace field, missing URL placeholder and removed home/pricing/example blocks.
- Strict copy lint:126rendered states,0findings. Current catalog contains660active localized entries plus shared source labels/units and scoped text/account/report/audit dictionaries.
- All56text-tool cases, bilingual duplicate undo/debounce/handoff, four-view colour examples/alpha/suggestions/matrix/copy/local-image/slider checks pass.
- Documentation controls pass in four locale/viewport combinations, including checklist progress counts, chooser, required fields, freshness and axe.
- All128public-tool page/viewport axe/overflow checks pass. The demo remains a deliberately inaccessible,noindex fixture.
- Preview consent fixture passes both locales/two widths: reject/reopen/accept/persistence, no preview prose, no Google requests, no private consent UI. Node's explicit --test-force-exit is used for standalone Puppeteer runners after awaited assertions/browser cleanup.
- Private report fixture passes390/1280, compact circular filters, axe, escaped evidence, GET-only refresh and captured-tool reuse without new jobs. All four captured-site/cache/private-empty-report fixtures pass; retry fixture also passes. Test selectors wait for actual controlled state and Collapsible content; ordinary journey tests remember denied consent so the separately tested banner cannot intercept their clicks.

Independent reviews: Card composition/keys and actual primitive migration reviewed; one Progress accessible-name defect was corrected with aria-labelledby and then the full tool axe sweep passed. Scanner recovery reviewed with no remaining P1/P2 finding. A pre-main image-budget fixture race was corrected using a held deferred script, retaining failure/no-pass expectations; the engine policy was not weakened.

See docs/scanner-runtime.md for the exact Chrome incident, bounded partial results and one successful local heavy-page retest. The new Sandbox partial-result branch was subsequently verified in one actual hosted desktop job, with its private report also rendered; see the hosted record below. This is not a paid or production release. No production deploy, merge, DNS change or paid-service activation is authorised by this UI work.


## Review preview and CI

Verified implementation:e2f57b3236f2d97229be71c7739f19b9a03362c6.
Preview:https://legibly-r7iuqyeqa-henrikhellstromgbgs-projects.vercel.app (protected,noindex).
CI:https://github.com/henrikhellstromgbg/legibly/actions/runs/46441022862 (passed).

Hosted Swedish/English page smoke passed public OG/X/canonical metadata, logo/icons, compact black acceptance, remembered choice and0Google requests; private dashboard remained without consent UI/social metadata. Actual hosted scanner and private report also passed the bounded verification in docs/scanner-runtime.md. No credentials, capabilities or customer report bodies are committed here. The screenshot gallery is updated for the actual component controls. Production/DNS/billing remain unchanged.
