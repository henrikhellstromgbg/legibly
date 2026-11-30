# Traffic monitoring

Updated 29 November 2026. Deployment and provider verification are recorded separately; setup alone does not establish a traffic baseline.

## Accounts and configuration

Existing Google Analytics account `henrikhellstrom` (`394443069`), dedicated new property **Legibly** (`566218553`), Stockholm reporting timezone and SEK currency. One web stream, **Legibly websites — Swedish and English** (`16441016772`), measurement ID `G-JRHFKK96BL`, covers both public domains. Use the hostname dimension to separate them. Cookies and consent are independent on each domain; no cross-domain linker or user ID is configured.

Enhanced Measurement is off (including automatic history pageviews, forms, outbound links, search and downloads). Google Signals and user-provided data collection are off. Granular location/device collection is off. Ads personalisation was disallowed for all regions. Event and user retention are both two months, with reset on new activity off; these controls do not limit Google's aggregate standard reports in the same way. No unrelated account/property settings were changed.

Event-scoped custom dimensions were created for `tool_id`, `locale`, `article_id` and `code`. Definition/reporting propagation can take time. `tool_success` is configured as a key event, counted once per session with no monetary value; it is a useful-tool-use indicator, not a sale.

## What is measured

Only explicit production public hosts with indexing/readiness enabled can load analytics. A visible bilingual consent prompt offers equal accept/reject choices. No Google script or request is made before acceptance. Rejecting persists for six months. Settings remain available at the bottom of public pages; withdrawal disables collection, removes analytics cookies and reloads to remove Google listeners.

Manual `page_view`, `tool_open`, `tool_success`, `tool_error` and `article_to_tool` events use fixed public page/tool/article IDs. Query strings, fragments, pasted text, submitted URLs, report evidence, filenames and free-form errors are excluded. Referrers are reduced to origin. No pre-consent event queue or backfill. Preview, private account/report/share paths and unknown paths are excluded. This is consent-based measurement, not a count of every visitor; blocked scripts and declined consent reduce totals.

Tool success means a valid calculation, completed scan or explicit export/generation action, not a claim that the user's website complies. Failed scans use allowlisted error categories. Default demonstration colour values do not count as successful use. Text computations are counted once per tool mount after input produces a supported result; colour/document events use explicit interactions. Do not interpret all event counts as unique people.

## Reading the reports

- GA Reports → acquisition: visits by source/medium; external referrer origins identify observable answer-engine visits. All incoming UTM values are deliberately ignored to avoid accidental personal-data collection. A citation without a visit is not measured here.
- GA engagement/pages: views by public page and hostname; compare Swedish/English using hostname or interface locale.
- GA events: `tool_open` → `tool_success`, split by Tool ID; `tool_error` split by its fixed code. Article ID on `article_to_tool` identifies useful guide referrals.
- Returning users are GA's consented-device estimate, not authenticated customer retention. No new cross-site identity is added.
- Search Console/Bing: search impressions, queries, clicks, indexing and sitemap results. Their data is separate from GA visits and may lag.
- Commercial conversion is not enabled while billing/paid monitoring are disabled. Never label a tool success as revenue.

No recurring paid research, advertising, live billing or customer email was activated. Privacy/support contact: info@legibly.eu (both domains). Public explanation: `/privacy`.

## Verification

Five analytics unit tests, production build, TypeScript and ESLint passed. The reproducible isolated Chrome check (`scripts/verify-analytics.mjs`) passed mobile consent, rejection persistence, safe accepted payloads, one SPA pageview per navigation, withdrawal, edited colour calculations and document generation. Google network is intentionally mocked in this regression test. A real live collector probe found an automatic connected-tag initialisation before the explicit property configuration. The correction applies safe global defaults before Google’s `js` command. A new sixth unit test and an actual-library browser mode verify exactly one initial pageview, no raw query/referrer/UTM data and no private-history events; collector calls are intercepted in that regression test. Live acceptance evidence follows below.

## Disable / rollback

Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` empty or `LEGIBLY_INDEXABLE=false` in the production environment and redeploy to stop loading analytics. Preserve DNS ownership records. Visitors can withdraw via Analytics settings. Provider-side deletion requests are separate from cookie deletion. The previous Vercel production deployment is retained in infrastructure-setup.md.


## Live release result

Final production deployment `dpl_Ffx5k49sGdaXLvtKnnBm9EYYALGT` uses source `6378eaa`. Independent real Chrome sessions on **both** legibly.se and legibly.eu observed no Google request before consent, exactly one actual initial pageview, tool_open and tool_success on an edited contrast example, all collector responses 204, no synthetic query/hash/input leakage and host-only consent/analytics cookies. The real regression mode separately verifies no collection after a private history transition. Public pages were checked at 390/1280 px:16 checks, no tested axe violations or overflow. Evidence: [production-traffic-verification-2026-11-29.json](production-traffic-verification-2026-11-29.json).

These are successful collector delivery checks, not a promise that GA's new-property reports have finished processing. The owner UI initially showed no realtime data; standard reports can take24–48 hours to populate. A few synthetic verification visits/events may appear in the initial baseline. Watch the dedicated [Legibly property](https://analytics.google.com/analytics/web/#/a394443069p566218553/realtime/overview), not another site's property. Consent rejection, blockers and bot filtering can reduce observed totals.

Final local checks:278 passed,3 opt-in skipped; six analytics unit cases; TypeScript/ESLint/build passed. Production scanner and real cron evidence are recorded separately. No real customer input or address was sent during analytics verification.

## Redesign preview, 30 November 2026

The protected redesign moves completed scans to a private report route. Its public launcher emits fixed `tool_start` after a job is accepted; private report pages emit no Google events. Completions remain measurable in the persistent job store, rather than adding Google to reports. Pricing is explicitly allowlisted as a public page with fixed metadata. Existing production keeps its previous inline scan metrics until the redesign is released. See `redesign/verification.md`; no production analytics settings were changed by the preview.
