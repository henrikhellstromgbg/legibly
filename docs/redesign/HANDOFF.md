# Legibly redesign: handoff prompt

Paste everything below the line into the agent, with this folder available in the repo (for example at `docs/redesign/`).

---

You are updating the design of legibly.eu, a Next.js site on Vercel with a Railway-hosted Puppeteer + axe-core scanner. Implement the new design described here across the existing site. Keep all current functionality and the scanner API unchanged unless a step below says otherwise.

## Reference material in this folder

- `tokens.css`: colours, type, spacing, radii and shadows as CSS custom properties. Use these, do not invent new values.
- `reference/*.dc.html`: one HTML mockup per page. They are design references, not production code. Read the markup and inline styles for exact layout, sizes and copy. Ignore `<x-dc>`, `<helmet>`, `<sc-if>`, `<sc-for>`, `{{ }}` holes and the `DCLogic` script; they belong to the mockup tool. The script blocks do show intended behaviour (scan progress, contrast maths).
  - `Main.dc.html`: home with scanner
  - `Scanning.dc.html`: live scan progress
  - `Report.dc.html`: report
  - `Tools.dc.html`: tools index with contrast checker
  - `Guides.dc.html`: guides index
  - `Pricing.dc.html`: pricing and FAQ
  - `System.dc.html`: palette, type scale, workflow and navigation map

## Design direction

Airy and reliable, but compact. Calm white surfaces, deep slate text, one blue for every action, and a yellow highlighter as the signature: the brand idea is "we highlight what's wrong".

- Font: Atkinson Hyperlegible 400 and 700 for everything (load via `next/font/google`). Monospace only for code snippets.
- Highlighter: `box-shadow: inset 0 -0.34em 0 var(--lg-highlight)` with `padding: 0 4px` on a `<mark>` or `<span>`. Use it on one key word per page heading and to point at problems in examples. Never as a full background block.
- One dark band per page at most (slate `--lg-ink` background), used for "How it works" on home and the featured guide.
- No gradients, no emoji, no eyebrow labels above headings, no decorative illustrations beyond the skeleton previews in the mockups.
- Severity always has a text label, never colour alone.

## Spacing rules (compact)

- Page container: `max-width: 1120px`, `padding-inline: 32px`.
- Section padding: 64px vertical. Hero: 72px top, 48px bottom. Inner pages intro: 56px top, 32px bottom.
- Grid gaps 16 to 20px for cards, 32px between a heading and its grid.
- Cards: 1px `--lg-line` border, radius 16px, padding 20 to 28px.

## Navigation

- Top bar on every page: logo (links home), then Scan, Tools, Guides, Pricing, and Svenska on the right linking to legibly.se. Mark the current section with `aria-current="page"` and bold ink text; others muted.
- Report page: side list of issue areas with counts (All, Forms, Images, Text, Links, Headings). It sits left on desktop and stacks above the issues on mobile. Not sticky.
- Footer on every page: the automated-scan disclaimer, Privacy, Contact, Svenska.
- Cross links: each report issue links "How to fix" to its guide and, where relevant, to a tool (contrast issues to the contrast checker). Home tool cards link to Tools and Guides.

## Scan workflow (main behaviour change)

1. Home: URL field, Desktop/Mobile segmented control, "Check the page" button. Keep the existing privacy note under the form.
2. On submit, create the scan and navigate immediately to its own URL, for example `/report/[id]`. Do not show a spinner on the home page.
3. `/report/[id]` while running shows the Scanning layout: URL and viewport, a progress bar, and six steps (Loading the page, Headings, Images, Forms, Links, Text and contrast). Each step is pending, active (spinner) or done (green check plus issue count). A page preview on the right gains numbered pins as areas finish. Use `aria-live="polite"` on the step list and a real `role="progressbar"` with `aria-valuenow`. Respect `prefers-reduced-motion`.
   - If the scanner only returns a final result, drive the steps from real events if available (SSE or polling with partial results). If not, advance the steps on polling and complete them all when the result arrives. Never fake counts.
4. When done, the same URL renders the Report layout in place: severity tiles (Critical, Serious, Moderate, Passed checks), the side list of areas, issue cards (severity pill, area and element count, title, one-line explanation, code snippet of the element, "How to fix", "Show on page"), then the upsell card for the full report.
5. "Rescan" on the report starts a new scan of the same URL and viewport.

The page must survive refresh and be shareable at every stage.

## Pages to build or update

- Home: as `Main.dc.html`. Sections in order: hero with scanner, example scanned page with pins, What the scan checks (five cards with mini visuals), How it works (dark band), pricing teaser, Tools for the fixes, footer.
- Scanning and Report: as above, one route.
- Tools: the colour contrast checker is functional (WCAG relative luminance, pass for body text at 4.5:1 and large text at 3:1, live sample). Other tools as cards; tools not built yet get a "Soon" tag and are not links.
- Guides: search field, topic filter chips that actually filter, a featured guide card, and a list with topic and reading time. Keep existing guide content and URLs; only restyle.
- Pricing: Free scan, Full report, Larger audits, then FAQ with `<details>`.

## Copy rules

- Keep copy short and plain. Use the copy in the mockups as written.
- No eyebrow labels, no over-explaining; use simple bullet lists.
- Avoid em-dashes and en-dashes in prose (en-dash only in ranges).
- Placeholders in square brackets, like `[YOUR PAYMENT METHODS]` and `[CONFIRM]`, must be confirmed with Henrik before shipping. Do not invent prices, payment methods or legal claims. The €9.90 per-page price is the current working price.
- Sample data in the mockups (example.com, issue counts, scan time) is illustrative only. Real pages use real data.

## Accessibility (non-negotiable, this is an accessibility product)

- WCAG 2.2 AA throughout. Text contrast at least 4.5:1, including small grey text (`--lg-text-subtle` is the lightest allowed).
- Real `<button>`, `<a href>`, `<label for>` elements; visible focus ring `3px solid var(--lg-action)` with 2px offset.
- Touch targets at least 44px.
- Decorative skeletons and pins `aria-hidden="true"`; the issue list next to them carries the meaning.
- Works at 390px wide: nav wraps, grids collapse, side list stacks.
- Run axe-core (the project's own scanner is fine) on every new page and fix all violations before finishing.

## Done when

- All six pages match the references at 1280px and work at 390px.
- The scan flow goes home → `/report/[id]` (live) → report in place, with refresh and share working.
- Lint, type check and build pass; axe reports no violations.
- You list any placeholders still open and any place where you departed from the references, with the reason.
