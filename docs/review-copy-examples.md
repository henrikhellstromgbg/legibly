# Review fixes: copy and colour examples

## Completed

- Replaced all eight remaining opaque `content`/`content-N` copy keys with names describing their actual data: scan checks, scan steps, plan cards, frequently asked questions, audit sections, metadata fields, text metrics and scan progress stages. Existing translated arrays and objects retain their values.
- Headings now use one localised string with `[emphasis]` markers. A shared `MarkedText` pattern renders React text nodes and `<mark>` without HTML injection. Home, pricing, guide index and tool index all use it. Translations can place emphasis anywhere or omit it.
- Homepage guide/readability links use the central `siteRoute` map.
- Synthetic colour examples now live in `lib/colour-examples.ts`. Inputs in the modern colour tools and the older contrast tool are unchanged; CSS/design tokens do not control calculator examples. The black input used only to validate simulation strength remains a calculation sentinel, rather than example content.

## Verification

- Before edits: 23 existing text-example, colour and colour-distinction tests passed.
- After edits: `node --test lib/marked-text.test.ts lib/colour-examples.test.ts lib/tool-examples.test.ts lib/colour.test.ts lib/colour-distinction.test.ts` — 27 passed.
- `npx tsc --noEmit` — passed.
- Targeted ESLint covering all owned changed modules and consumers — passed.
- Marker tests cover reordered emphasis, headings without markers, unfinished/empty markers and HTML-looking text.
- Central colour examples are checked through the actual contrast, suggestion, palette, conversion and colour-vision engines. Existing exact OKLab distances are preserved.

Full build, browser checks and overall cleanup verification are recorded in the parent review delivery. No production deployment was performed in this pass.
