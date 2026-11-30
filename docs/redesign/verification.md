# Redesign acceptance

30 November 2026. The supplied desktop/mobile direction is implemented in both existing locales, with existing tools and articles retained. The scanner API, isolated Vercel Sandbox engine, Neon queue and live production domains were not replaced.

## Review preview

Initial verified hosted runtime: commit `8552870`, deployment `dpl_DD6nd19LQJGgE5jVdguSNsPJLT5a`, <https://legibly-cflm4neka-henrikhellstromgbgs-projects.vercel.app>. Vercel authentication protection and noindex remain enabled. The owner can access the preview through the existing Vercel account. A later test/documentation milestone also adds the screen-reader completion announcement; its preview is recorded below after the final build.

One real mobile scan went from the homepage to its own private report, completed through the existing hosted scanner and persisted in the isolated preview database. Page status completed, complete resource coverage, axe 4.11.2, ten passed checks, one inconclusive check, zero automated failed rules. Refresh created no additional job; the capability fragment survived the global skip link. No Google request was made. Eight further hosted desktop/mobile page probes passed. This used one normal preview allowance unit, no production allowance or counter reset. See `verification/hosted-preview.json`.

Production remains on `dpl_Ffx5k49sGdaXLvtKnnBm9EYYALGT` from the previous launch; it was independently read back after creating this redesign preview. No promotion, production DNS change or live billing action was performed.

## Functional and accessibility evidence

- 291 unit tests passed; three opt-in engine/database cases skipped. Targeted capability, report classification, guide filters, reading estimates and analytics cases passed.
- TypeScript, ESLint and Next production build passed.
- Twelve home/pricing/privacy checks across sv/en and 1280/390 px: HTTP 200, correct language, zero tested axe violations or horizontal overflow.
- Twelve tools/guides/article checks across the same locales and widths: zero tested axe violations, no overflow or browser errors, actual Atkinson loaded. All 13 guides per locale and all 32 tool cards remain server-rendered.
- Guide search/category combinations, no-results handling and filter persistence after refresh passed. The compact contrast preview rejects invalid input and verifies 21:1 and 4.48:1 threshold cases with the existing engine. The full alpha/AAA tool remains available.
- Browser scan fixtures: one POST on double submit; refresh is GET only; missing capability makes no scan request; rescan creates a new job with the same URL and viewport; copied links carry a fragment only; private responses are noindex/no-store/no-referrer; no Google requests occur on private reports.
- Report fixtures: all/area/other filters work, minor and unrated findings remain visible, captured HTML is inert, scope buttons preserve the capability, and direct issue-tool actions open the captured audit without a new POST. Pending and final report axe checks pass at 390/1280 px.
- All visual surfaces were compared with the supplied references. Independent visual assessment passed after integrating sharing into report actions, collapsing extended guidance, compacting FAQ rows and restoring bullet markers. This is visual review, not an assertion of full WCAG conformance.

Machine-readable summaries live in `verification/`. Larger screenshots and the diagnostic first-900px pixel-difference overlay are ignored local artifacts under `.omx/artifacts/visual-ralph/legibly-redesign/`. Pixel differences include expected copy, live data and heading/section differences; no pixel-identity claim is made.

## Reproduce

Use installed Node and Chrome; no additional packages are required. Build first with `npm run build`, then start the local review server with `LEGIBLY_URL_TOOLS_ENABLED=true npm run start -- --port 3080`.

Run `npm run test:redesign:flow` and `npm run test:redesign:report` separately. Both intercept scan requests and create no real jobs. Set `LEGIBLY_REDESIGN_ORIGIN` to another local origin or `PUPPETEER_EXECUTABLE_PATH` to an installed Chrome binary when needed. The runners reject non-local origins. `node scripts/capture-redesign.mjs` captures the public page screenshots; the fixture runners capture pending/completed reports. Never use public production scan traffic as a substitute for these fixtures.

Reference HTML ignores mock-tool tags and DCLogic as requested. Reference screenshots used self-hosted Atkinson and normalised border-box sizing. Dynamic placeholders were reviewed against their markup rather than treated as pixel-exact generated content.

## Open commercial placeholders and deliberate departures

| Reference item | Implemented decision | Remaining owner decision |
| --- | --- | --- |
| `[YOUR PAYMENT METHODS]` | No payment-method claims or checkout; FAQ explains paid services are not available | Select/test payment methods before paid launch |
| `[CONFIRM]` free same-page rescan | No free/unlimited promise; rescans are explicit new jobs under existing budgets | Confirm paid entitlement/rescan allowance |
| €9.90/page | Clearly marked as a proposed working price, not purchasable | Tax, final scope, delivery and price confirmation |
| Full report/PDF upsell | All existing findings stay free; JSON works; paid export is planned | Verify paid/PDF entitlement flow before offering it |
| Larger manual audits | Future self-service multi-page work, no personal manual-audit sales flow | Optional partner service may be defined later |
| “Results in under a minute” | Replaced with useful-results copy; no unsupported timing guarantee | None needed for the free preview |
| Precise live area progress | Honest queued/running status and indeterminate progress; counts appear only with actual evidence | Backend partial events could improve granularity later |
| On-page screenshot/pins | Labelled illustrative skeleton while running; captured selectors/HTML on completed reports | Actual geometry is unavailable and is not invented |
| Three free findings / hidden remainder | All current free findings and all built tools retained | No artificial paywall introduced |
| Unhelpful alt text / heading skips | Copy separates machine findings from questions requiring review | Human judgement remains outside automated claims |
| Tools-index two-input checker | Compact opaque preview backed by existing contrast engine; full tool linked | No feature removal |
| Private report metrics | Google stays off on reports; public launcher records only fixed `tool_start` | Job-store counts provide completion evidence; GA completion events are not sent from private reports |

The private capability is in the fragment, outside HTTP URLs, referrers and analytics. Anyone holding it can read the report until expiry; the interface states this. Sharing and skip/scope actions preserve it. Do not paste it into public tickets or expose it as an indexed URL.

## Final review deployment

Final runtime `da58ed3`, deployment `dpl_BBdV5mttok5UehywbePXRHmV72VC`: <https://legibly-aq3x88tmf-henrikhellstromgbgs-projects.vercel.app>. This includes the screen-reader completion announcement and repeatable browser runners. Ten final hosted sv/en home/tools/guides/pricing/private-route checks returned200 with noindex; private report responses also retained private cache control and no-referrer. See `verification/final-preview.json`. The scanner integration and refresh proof above were obtained on the immediately preceding runtime; its only subsequent application change is the completion announcement. The preview requires the existing Vercel sign-in, and production was not promoted.

## Tool illustrations and contact update

The owner-supplied icon pack is integrated in preview <https://legibly-qnrzh0su9-henrikhellstromgbgs-projects.vercel.app/tools>, runtime `38a0bf8`, deployment `dpl_HDBYKGea5oqkvGKHEDrcbvykz8Wp`. Thirty original SVGs are in `public/tool-icons/`, with their filenames recorded in each tool's registry entry. Both locales use the same assets. Each is decorative, centred at 240px maximum width within the 100px grey preview area; normal browser lazy loading remains enabled. The remaining tools, Line sorter and Plain-text extractor, retain their previous visuals because the supplied README lists no assets for them.

Local and hosted Chrome checks across sv/en at 1280/390px verified all 32 cards, 30 distinct successfully loaded images, empty alternatives/aria-hidden, exact preview dimensions/colour, two fallbacks, correct contact links, no horizontal overflow and zero tested axe violations. The test explicitly loaded offscreen lazy images before checking them. Static SVG inspection found only allowed drawing/text elements and no active/external references. Existing catalogue tests (4/4), targeted ESLint, TypeScript and local/hosted builds passed. See `verification/tool-icons.json`.

Contact and privacy links in both languages use `info@legibly.eu`. Production has not been promoted by this preview update.

## Duplicate-line tool clarity

The list-cleaning purpose is now explained in Swedish and English, with an email-list example containing two repeated lines. Input and cleaned output have distinct labels. A live summary reports duplicate removals separately from optional blank-line removals and explicitly reports when no duplicates match the current options. The replace action names what it replaces; copy, download and undo remain available. Engine comparison rules are unchanged.

Production build, TypeScript, targeted ESLint and all 31 text-engine tests passed. `node scripts/verify-duplicate-lines.mjs` passed on Swedish mobile (390px) and English desktop (1280px): example counts, preserved input, replace/undo, unique input, case/whitespace options, separate blank-line counts and no horizontal overflow. The browser test uses a local server and sends no scans. This change is prepared on the existing review branch; production remains unchanged.


Duplicate-line clarity preview: <https://legibly-67was8jbi-henrikhellstromgbgs-projects.vercel.app/tools/duplicate-lines?lang=sv>, runtime `c823dcd`. Hosted Swedish/mobile and English/desktop browser checks passed the same example/options/replace/undo/overflow cases as local checks. Both responses returned 200 and noindex. Bypass was restricted to the exact preview origin; production was not promoted.
