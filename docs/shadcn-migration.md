# Shared UI migration

Scope: replace product UI controls with locally owned shadcn/ui components, retaining Legibly's approved design and behavior. Explicit owner request, 30 November 2026. Cookie notice becomes compact and its acceptance action black. No production deployment or merge.

## Cleanup plan and behavior contract

1. Configure shadcn for existing React 19 / Next 16 / Tailwind 4; preserve tokens and existing layout CSS, no stylesheet reset.
2. Consolidate buttons, fields, labels, tables and disclosures in components/ui. Keep native form events, refs, semantics and selectors; adapted native controls avoid a behavioral rewrite of the scanner and tools. Specialized layouts use unstyled variants within the shared implementation.
3. Migrate tool, scanner/report/account and editorial consumers in separate bounded slices. Do not rewrite calculations, fetching, consent or privacy logic. Keep the deliberately inaccessible demo as an explicit test fixture.
4. Validate with existing regression suites before considering the migration complete: unit tests, lint, production build, transform layout, tools accessibility/overflow, consent choices and private-route exclusions. Capture desktop/mobile cookie views. Existing regression coverage locks behavior; add compact-width, height and black acceptance checks to the consent fixture.
5. Review changes independently, push a reviewable commit and verify protected preview. No automatic production release.

## Regression boundaries

Native radio/checkbox events and form submission, details open/onToggle/ref, label association, CSS grid child relationships, table header scopes, readonly and disabled states, color/image controls, report capability handling and consent persistence must retain their current behavior. Tables must not acquire extra wrappers that disrupt layout. Existing SVG logo and icon assets remain unchanged.

## Verification

Fresh verification evidence and official sources are recorded below. Hosted preview verification follows the final commit.

## Implemented architecture

`components.json` configures local shadcn/ui source ownership for the existing Next/React/Tailwind stack. Existing Slot, CVA, clsx and tailwind-merge already provide the required dependencies; no new runtime package or theme reset was needed. Button, Input, Textarea, Label, Badge, Card, Separator and Table families share Legibly tokens. Native Checkbox, NativeSelect and Disclosure are explicitly documented compatibility adapters, retaining browser events and details semantics. Specialized existing designs use unstyled variants rather than replacing their tested CSS. This is a shadcn-based component layer, not a claim that native controls were replaced with Radix behavior.

All product button/field/label/table/disclosure consumers in tools, scanner, report, account, directory, articles and pricing now use that layer. The deliberately broken demo retains its raw test fixtures. Semantic article/section/navigation structure stays native HTML. Source AST round-trip checks for the tool and scanner slices prove handlers, attributes, expressions, text and structure unchanged apart from imports, tag substitutions and compatibility props.

Official sources inspected: [Next installation](https://ui.shadcn.com/docs/installation/next), [Button registry](https://ui.shadcn.com/r/styles/new-york/button.json), current Radix registry [Textarea](https://ui.shadcn.com/r/styles/radix-nova/textarea.json), [Card](https://ui.shadcn.com/r/styles/radix-nova/card.json), [NativeSelect](https://ui.shadcn.com/r/styles/radix-nova/native-select.json). Components are locally adapted source, not an unmodified registry installation. Standard semantic theme aliases map to existing Legibly tokens for future components.

## Cookie and brand follow-up

The notice is a bottom-left panel, maximum440px wide, with one short consent explanation, a privacy link, equally reachable accept/reject actions and black acceptance. Its settings control is a compact text button. Preview-only explanatory text stays visible and acceptance still never loads Google. Existing permission, remembered choice, withdrawal and private-route behavior are preserved.

Supplied `public/legibly-logo.svg` is used in both language headers. Updated transparent `app/icon.svg` is the owner's source; `favicon.ico` has16/32/48px entries and `apple-icon.png`180px. Alpha-pixel checks confirmed transparent background and opaque artwork. No invented background was added.

Fresh local tests before social metadata integration:322unit tests pass/9opt-in skips; lint/build pass;28Playwright layout tests pass;124copy states/0findings; consent browser fixture passes both languages and widths, including compact dimensions, black action, reject/reopen/accept/persistence and zero Google requests. Private report fixture passes axe at390/1280, read-only refresh, escaped evidence and captured-tool handoff without POST. Independent review found no P1/P2 in the UI migration.

Final integrated build and lint pass after semantic theme aliases and social metadata. Eleven metadata/article checks pass. Desktop/mobile browser smoke passes both locales for page-specific OG/X metadata, canonical URLs, logo and icon assets, compact black acceptance, persistence, zero Google requests and private exclusions. All128tool page/viewport axe/overflow checks pass. All56text-tool cases reached passing assertions. The standalone Puppeteer text and consent runners retained Node25 handles after printing their passing assertions; the separate Playwright smoke exited normally. This local runner-cleanup limitation is recorded rather than treating idle runners as completed processes.

Social cards: `public/social/legibly-sv.png` and `legibly-en.png`,1200×630. Reproduce with `node scripts/generate-social-images.mjs` using the installed Next ImageResponse and bundled font. Public pages explicitly opt into `lib/social.ts`; private paths have no inherited social image. Images use canonical language domains, so public sharing crawlers can refresh them only after an authorised production release. No external sharing outcome is claimed from a protected preview.

## Protected hosted preview

Verified implementation commit `465e8884bf8a6d36e40437f237bfa9c2c42d09c8` on Vercel preview deployment `dpl_3gQQe7tJSTwmyiYNHZi5Fzi9vCw1`:
https://legibly-md5qwn1jq-henrikhellstromgbgs-projects.vercel.app

The same final browser smoke passed against hosted Vercel for Swedish and English: home/tools/tool/guides/pricing/privacy return200 with expected canonical OG/X metadata; supplied logo and icon/social files load; compact black acceptance works at390/1280, choice persists on reload, no Google requests occur, and private dashboard has neither consent UI nor OG image. Preview protection remains enabled; the test bypass was scoped to this exact owned origin and is not recorded here. Public social-image URLs intentionally point at canonical production domains and are not claimed live before release.

GitHub quality run for the implementation: https://github.com/henrikhellstromgbg/legibly/actions/runs/46427010816 . Status should be read from GitHub; local build/lint and hosted smoke passed. PR1 contains the updated56screenshots and both social cards. No production deployment, merge, DNS change, payment or new paid service occurred.
