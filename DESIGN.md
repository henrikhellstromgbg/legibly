# Design

## Source of truth
- Status: Active. Last refreshed: 2026-11-30.
- Primary surfaces: home scanner, running/completed report, tools, guides, pricing; Swedish and English from one application.
- Evidence: `docs/redesign/tool-icons/README.md` and its supplied decorative SVGs; `docs/redesign/HANDOFF.md`, supplied `tokens.css`, seven `reference/*.dc.html` files; existing scanner/report models, tool catalogue, article system, privacy and analytics boundaries.
- The supplied references are the approved direction. Their invented sample findings are illustrative. The handoff's Railway description is obsolete: retain Vercel Sandbox and Neon.

## Brand
Calm, compact and reliable. White surfaces, slate text, action blue, yellow underline highlighter on one heading word. No gradients, emoji, ornamental heroes or eyebrow labels. Trust comes from actual evidence, accurate scope and functioning controls.

## Product goals
Make the scanner the primary entry point, keep useful findings free, and let related tools investigate the captured audit. Preserve working tools, article URLs, Unicode language support and privacy. No compliance certification, personal manual-audit service or activation of live payments.

## Personas and jobs
Small web agencies and website owners need to understand findings, share a bounded report and make fixes. Developers need selectors, HTML and rule references. Desktop and mobile, keyboard and assistive technology are primary contexts.

## Information architecture
Global Scan, Tools, Guides navigation, reciprocal language switch, Privacy and Contact footer. `/report/[id]` holds pending and final states with an explicit private capability fragment. Existing tool and localised guide URLs stay stable. Private paths have no indexing, shared caching or Google collection.

## Design principles
Use the reference hierarchy and token scale; adapt copy only for factual accuracy, localisation and existing capabilities. Keep inconclusive checks, failed pages and limited states visible. Useful functionality takes precedence over decorative parity or unsupported sales claims.

## Visual language
Use `app/theme.css` as the semantic palette, radius and control-size source; legacy `--lg-*` names are aliases. Product compositions/styles belong in `components/patterns`; `components/ui` contains the shadcn primitives. Atkinson Hyperlegible 400/700 through next/font/google; monospace only for evidence/code. Container1120px, gutter32px, sections64px, hero72px/48px, intro56px/32px, card radius16px and control height48px (hero56px). Mobile headings scale down to avoid overflow. One dark band per page maximum; underlining rather than full yellow blocks.

## Components
Global SiteHeader/SiteFooter, ScanLauncher, ScanJourney, ReportView, existing ColourTool and all other tool engines, existing article renderer. Root owns shared tokens/chrome/home/pricing; bounded lanes own scan navigation, report presentation and catalogue/article surfaces. Reuse source engines and APIs rather than copying mockup scripts.

## Accessibility
Target WCAG2.2AA, without claiming an automated test establishes conformance. Text contrast4.5:1; use text labels with severity. Visible3px action focus ring/2px offset, targets44px minimum. Decorative skeletons/pins hidden from accessibility tree. Semantic forms, named filters, meaningful headings, escaped evidence and no clickable divs. Progress must reflect known states; no fabricated counts or percentages. Reduced-motion removes spinning/transition effects. Run axe plus keyboard/overflow checks on the new surfaces.

## Responsive behavior
Verify1280px and390px. Navigation wraps; grids collapse; report filters stack above content and are not sticky. Inputs use16px minimum; long URLs/selectors wrap and code scrolls. No fixed-width children that force horizontal scrolling.

## Interaction states
Home creates one job then navigates immediately. Refresh/polling reads that job without creating another. A capability fragment permits explicit sharing until expiry; no access without the token. Current backend returns queued/running/final, so area-level results stay unknown until actual evidence arrives. Failures, expired links and timeouts are explicit and never passes. Rescan creates a new job. Existing report evidence can seed audit tools without another scan.

## Content voice
Short plain English and natural Swedish. Preserve sourced legal/product qualifications. No invented delivery times, findings, reviewers or payment methods. €9.90/page is a proposed working price, not an active checkout. Larger manual audits are not an offered Henrik service. Do not truncate the existing useful free findings to manufacture a paywall.

## Implementation constraints
Next16/React19, existing CSS/Tailwind and libraries only. Read installed Next docs before framework changes. Preserve Puppeteer/axe, protected preview, database/queue/SSRF isolation, rates and consent analytics. No production scanner fixture spam; use local/browser fixtures and one bounded preview smoke where necessary. Prepare protected preview and reviewable commits; do not activate payments or publish unconfirmed commercial placeholders.

## Open questions
- Payment methods, tax presentation, paid entitlement/PDF offer and rescan allowance need owner confirmation before any paid offer ships; checkout remains unavailable.
- Real screenshot geometry is not captured by the scanner; show captured element evidence, not invented on-page pins.
- Private report navigation intentionally stops Google tracking; scan starts are measured on the public launcher, completion counts remain in the job store.


Tool-card illustrations: use the supplied SVG files from `public/tool-icons/`, mapped by the optional tool registry `icon` field. Each is decorative, centred in a 100px grey preview area with an empty alternative. Both locales share the same asset. Keep the existing fallback for Line sorter and Plain-text extractor, which have no supplied illustration.

## Tool simplification, 30 November 2026

The owner’s 2026-12-01 cleanup supersedes the earlier explanatory tool layout. Show a title, labelled input, useful settings and immediate results. Omit repeated subtitles, generic method sections and duplicate controls; detailed teaching belongs in the linked guides. Keep concise qualifications beside uncertain/model-based results, and preserve real error, partial-coverage and scope evidence. Transform tools use two columns from 900px and stack on mobile. Copy and download are result actions. Settings stay visible, without expanding information views. Language-sensitive operations keep one compact named language choice; the optional reset to Swedish/English detection belongs inside that choice. Preserve keyboard access, announcements, memory-only text handling, engine logic and bounded scanner isolation. Tool-card illustrations cover all 32 tools; missing artwork gets an empty decorative surface. Numerical interpretation is descriptive, never a comprehension or compliance certificate.

## Shared UI and compact consent, 30 November 2026

Owner-authorised shadcn/ui migration: use locally owned primitives under `components/ui`, with configuration in `components.json`. Preserve Legibly tokens, typography, layouts, scanner and tool behavior. Existing specialized controls may use unstyled variants while sharing semantic/ref/event handling. Native fields and disclosures retain their DOM behavior; do not replace working forms with incompatible value/event contracts. The deliberately inaccessible demo remains a fixture. Cookie notice is a compact bottom-left panel, at most440px wide, with short consent text, equally accessible accept/reject actions and a black acceptance button. Keep the original optional-analytics boundary, remembered choice and private-route exclusions. Minimum targets40px for the compact notice,44px elsewhere. See `docs/shadcn-migration.md` for cleanup and regression boundaries.

## Complete shared library, latest owner overrides

Use actual locally owned shadcn/ui/Radix primitives and reusable product compositions under components/ui. No unstyled compatibility layer, raw form controls or inline styles in product TSX. Shared style sources are site.css, catalogue.css, report.css, scan-journey.css and tool-specific library styles; app/globals.css is the reset/theme entry point. UI copy lives in lib/i18n; authored guides and deterministic engine/configuration data remain in their own content/domain modules. lint:ui guards these boundaries. Native semantic editorial HTML is appropriate; the deliberately inaccessible demo is an explicit fixture.

Final refinements supersede earlier references: Cookie settings follows footer links with matching muted non-underlined styling. Home has no pricing block, pricing menu item or mock scan illustration. All tools is a centred actual button under the three tool cards. Only clickable cards get subtle shared elevation and a lighter border. Single-choice modes are radios, URL fields have no placeholder, and scope/link-lifetime qualifications sit at the report bottom. Preview prose and the local Next indicator are hidden without enabling analytics.

## Current interaction contract

Owner refinements2026-11-30: information, methods, settings, evidence and FAQ answers are static visible sections using the shared ContentSection pattern. Do not reintroduce expandable information panels or mobile-only collapsed settings. Real Select menus, consent/dialog lifecycle and mode-dependent fields remain functional controls. Root scrollbar space is stable; programmatic container focus has no outline, while actual keyboard controls and scroll regions use shared focus tokens. Tool headings use compact shared spacing. Repeated browser-processing captions and technical counter metrics are omitted. Numeric result glyphs use the shared numeric font token for an unambiguous zero.

Empty text analysis fields have no calculated result card or guide bars. Clear removes the result immediately; transform tools retain their readonly output placeholder fields. A comparison may still show valid changes if either input contains text.
