# Static tool and report sections

Owner scope: remove expanding information/settings views site-wide; explain/remove the character counter's code-point/UTF8 panel, remove repeated browser-processing captions, reserve scrollbar space, avoid focus outlines on programmatic wrapping containers, and compact tool heading spacing.

1. Reuse one semantic content-section pattern for always-visible labelled information/settings. Convert existing text/audit/colour/scan compositions and pricing FAQ; preserve real form controls, consent/dialog lifecycle, functional previews and report data.
2. Retarget report-scope/audit-tool jump actions to the static container. Preserve scrolling, selected tool, keyboard accessibility and private-report security; no scanner algorithms change.
3. Remove dead expander states/hooks/icons, obsolete captions/ARIA descriptions, and redundant technical counter panel. Keep stable section IDs and useful concrete evidence.
4. Update browser assertions and copy collection to the visible-section contract; verify stable layout with and without document overflow, correct focus on actual controls, headings/inputs spacing, and desktop/mobile tool/report flows. Release remains separate from implementation; the owner authorised merge/push/deploy on 2026-11-30.


## Integrated implementation

- Always-visible text/audit/colour/scan sections replace informational expanders; actual selection popups and consent dialogs keep their interactive semantics.
- Empty analysis input and Clear hide calculated result cards immediately. Transform output retains its readonly placeholder. LIX and English readability default to aligned before/after fields, evidence diffs and compatible formula scores.
- The searchable language control displays full language names from the local IANA CC0 catalogue. Detection remains explicitly limited to Swedish/English; catalogue choice does not claim translated UI or universal formula support.
- Scrollbar space is reserved at the document root; shared focus styling targets interactive controls rather than programmatic section containers.
- Production build, unit suite (348 passed, nine opt-in skips), strict copy audit (92 states, zero findings) and independent read-only review completed. Integrated browser, accessibility and release evidence is recorded in the release section of infrastructure-setup.md.


## Release verification

Owner-authorised release completed on 2026-11-30. CI passed all52Playwright cases; local matrix passed51plus its isolated timeout rerun. All56text-tool cases,128public axe/overflow cases, private-report fixtures and4website-tab fixtures passed. TypeScript, ESLint and UI boundary guard passed (49productfiles,0violations). Both public domains passed16post-release browser checks and the bounded hosted demo scan completed. See infrastructure-setup.md for the deployment, evidence and rollback.
