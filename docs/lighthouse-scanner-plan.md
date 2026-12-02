# Lighthouse in customer scans — 2026-12-01

The owner clarified that Lighthouse belongs in customer website scans, not just CI for Legibly. Keep the integrated Puppeteer/axe engine, isolated Vercel Sandbox, authenticated read-only gateway and existing resource quotas. Lighthouse adds separate lab performance/SEO/best-practice/accessibility category results; it never replaces deterministic axe findings or certifies legal compliance.

1. Persist an explicit Lighthouse request on public jobs so full scanner requests include it while standalone inventory/metadata tools do not gain extra latency. Existing jobs and scheduled monitoring default to the prior mode; no paid monitoring activation.
2. Pin Lighthouse 13.6.0 (Node>=22.19; project Node24) and use its supported existing-Page navigation API inside a dedicated hard-terminable Node Worker. AbortSignal alone does not bound Lighthouse audit computation. Use one initial navigation, followed by axe and inventory on that loaded page. Every request stays under existing interception/firewall/quota policy. Do not rely on Lighthouse-modified CDP blocked-URL lists.
3. Capture bounded category scores, optional lab metrics, warnings, engine/config/date/final-URL metadata and a small set of evidence-based diagnostics. Null/error/unavailable is never0 or a pass. Clearly identify the isolated gateway lab environment; these measurements are not CrUX/visitor data or directly comparable to PageSpeed.
4. Display Lighthouse separately in saved/private reports and JSON. Preserve detailed axe violations, incomplete checks and tested scope. Old reports without Lighthouse keep rendering.
5. Test real Lighthouse navigation, malicious/private/mutation requests, redirects, failures/timeouts/cleanup, score/null normalization, durable job opt-in and both locale/viewport report layouts. Verify Chromium143 compatibility, installed dependencies/snapshot, hosted preview execution, resource/cost bounds and output tracing before claiming hosted success.

Production release remains separate. No live billing, DNS, new hosting subscription or customer emails. Reuse existing preview database and Sandbox infrastructure; snapshot rebuild/testing uses the existing metered service within bounded VM lifetimes. Missing hosted credentials must not block local engine/UI tests.

Official evidence: https://github.com/GoogleChrome/lighthouse/blob/v13.6.0/docs/puppeteer.md ; https://github.com/GoogleChrome/lighthouse/blob/v13.6.0/docs/user-flows.md ; https://github.com/GoogleChrome/lighthouse/blob/v13.6.0/core/gather/navigation-runner.js ; https://github.com/GoogleChrome/lighthouse/blob/v13.6.0/core/gather/driver/prepare.js .


## Implemented safeguards and scope

- Full public scanner starts/rescans request Lighthouse. Standalone page metadata/inventory tools omit it. New SQLite/Postgres include_lighthouse column defaults0, preserving legacy and scheduled-job scope. Migration002is additive/idempotent; the current Postgres constructor applies it automatically. No production migration/deployment was performed.
- Lighthouse attaches to the exact existing guarded browser target from a trusted Worker. It creates no page. Heap limits are256/64MiB, phase lifetime<=20seconds plus bounded cleanup; local execution remains30seconds, Sandbox execution70seconds, command85seconds and VM100seconds. Actualmain-frameHTTPnavigation determines fallback: a missing worker/SDK can leave ordinary axe scanning available, while a failed/private navigation is never retried into a false pass.
- The parent retains interception, validates currentHTTPdocument/loader/origin before axe/recovery, restores the selected viewport and closes browser/VM as before. Worker termination handles non-cooperative computation; Worker execArgv is explicit so CLI-parent flags cannot break file execution.
- BFCache navigation and synthetic paste audits are omitted; full-page screenshot resizing is disabled. Read-only dialog overrides prevent Lighthouse from accepting confirmation/prompt actions. These exclusions are recorded as warnings. Default Lighthouse category scores therefore belong to this read-only gateway lab profile, not a standard PageSpeed run.
- Normalized JSON keeps four independent category scores0–100, five optional lab metrics, bounded diagnostics/warnings, version/date/finalURL/viewport and environment/throttling identifiers. Null/error/unavailable never becomes0. Axe findings, scoped passed checks and monitoring comparisons remain independent. Old reports render without a Lighthouse section.

## Verification

- Production build, TypeScript, full ESLint/UI guard passed (50productTSXfiles,0boundaryviolations).
- Full local suite:379passed,9opt-in/integration skips (388total), including effective SDK profile configuration and non-duplicated metric tests. Focused engine/security suite:37passed before the additional inherited-CLI-argument regression; that regression also passed.
-63Playwright cases passed on the built app, including five Lighthouse report cases acrosssv/en390/1280px, zero/null distinction, unavailable/legacy rendering, escapedHTML,16pxtext, score alignment and nooverflow/axeviolations.
- Existing private-report and complete scanner-flow fixtures passed: one fullscanPOSTwithLighthouse:true, GET-only refresh, identical rescan scope, private headers/capability preserved and no Google requests.
- The new trusted snapshot passed actual Node24.22.3/Chromium143/Lighthouse13.6 execution after native egress was denied; all four category scores were present. Only the existing feat/toolkit-launch preview snapshot setting was updated. Prior snapshot identifier is retained privately for rollback; no production environment or credentials changed.
- Next output tracing includes the Worker/source assets but **zero Lighthouse SDK files** in the Vercel Function. The traced API function files total approximately5MiB; Lighthouse runs in the isolated snapshot, not inside the web Function.
- Package audit comparison shows the existing high/critical advisories belong to package versions already in the previous lockfile. No new high/critical advisory was introduced by Lighthouse; this is not a clean-audit claim. No automatic broad dependency upgrade was performed.

Direct opt-in Neon credentials are not exportable from the existing protected preview settings; that direct integration remains skipped. Hosted HTTP job execution/refresh will independently verify the additive migration and persisted result. A new prepared image is required before any later production release; simply promoting web code with the old snapshot is insufficient.

## Cost and rollback

No separate scanner service, subscription or API key is added. Existing Pro/Sandbox/Neon are reused. Lighthouse shares a bounded300request/15MiBresource budget and a30second worker lifetime; free/public allowances and paid entitlements are unchanged. Snapshot preparation uses a bounded300secondtrustedVM and30dayimage retention. Measure actual walltime, requests, bytes and provider usage before changing allowances.

Rollback this feature by stopping includeLighthouse requests or reverting the application change, and restoring the previous preview snapshot setting. Keep the additive default0database column so existing/old code remains compatible. Do not remove persisted reports, alter DNS or roll back unrelated work. Paid monitoring, billing, email and advertising remain disabled as before.


## Hosted path regression

The first end-to-end preview retained a successful axe report but explicitly returned Lighthouse unavailable. A trusted Sandbox diagnostic proved the runtime working directory is /vercel while the offline fixture used /vercel/sandbox. Worker lookup is now relative to its trusted module URL, independent of working directory. Regressions cover actual SDK loading/Lighthouse results from an unrelated directory and true asynchronous connection failure retaining axe/inspection. The dependency snapshot remains valid because each job receives the updated allowlisted runtime sources. Hosted end-to-end result is recorded in the PR after the new preview is tested.


## Real-report accuracy and layout follow-up

Actual hosted results exposed environment-specific false transport advice: Network.loadNetworkResource does not use the guarded gateway path, and the gateway mediates protocol/timing and intentionally omits origin cache headers. The read-only profile therefore excludes robots-txt and its dependent is-crawlable, plus cache-insight, modern-http-insight and document-latency-insight before category scoring. Their absence is explicit in scope warnings. Supported DOM/SEO checks remain; the system neither opens unrestricted egress nor labels unsupported robots checks as passes. Five lab metrics remain visible, but their descriptive metric audits are not duplicated as improvement tasks. The gateway's effect on loading times is stated directly.

The actual English mobile report also revealed a1pxoverflow in the shared ContentSection auto grid track, outside the Lighthouse section. A minmax(0,1fr) track fixes it while preserving horizontally scrollable code/evidence tables. Browser fixtures include long real-shaped headings/metadata and retained code. Diagnostic descriptions render limited safeHTTPSlinks and inline code; rawHTML, credentialURLs and unsafe protocols stay escaped text. No Markdown dependency or HTML execution was added.

## Failed-report follow-up (1 December 2026)

User testing exposed an unsuccessful external-page scan presented with empty result tiles, filters, duplicate limitations and tools lacking captured evidence. Failed reports now retain the requested/final URLs, date, viewport, state and engine plus a single useful page failure; empty findings/navigation, unavailable Lighthouse duplicates and unsupported captured-page tools are omitted. The promotional report block and illustration caption are removed. Successful/mixed reports retain scope limitations once, and known scanner/Lighthouse scope messages are translated for Swedish. Unknown captured engine evidence remains unchanged.

The configured preview lacked `LEGIBLY_TRUST_PROXY`, making the conservative three-scan hourly fallback shared by all preview visitors. This flag is now enabled only for the existing direct Vercel preview ingress; global daily budgets, request limits and queue capacity are unchanged. Rejected starts/rescans use localized messages. No counters were reset. Safe, allowlisted gateway/page failure categories replace the hosted runner's generic catch message without exposing network internals or relaxing restrictions.

Local reproduction of the requested Aftonbladet URL through the real pinned-fetch gateway and resource policy succeeded with axe/inspection, while Lighthouse exceeded its independent 20-second phase. Hosted verification is recorded separately; local success does not prove that the external site accepts data-centre traffic.

Regression coverage now includes failed reports, localized rejected rescans, GET-only report refresh, and actual browser execution of the Sandbox orchestration with HTTP/gateway denials. The test command bounds concurrent test files to two so multiple Chromium/Lighthouse suites do not compete without limit and exhaust their real phase deadlines. Application scan deadlines remain unchanged.

Hosted verification of commit3544472 on the configured preview: a single real Aftonbladet scan completed in24.4seconds, retaining two axe rule violations across17elements, two review checks,32passedchecks and captured page inspection. Coverage was explicitly partial; Lighthouse reached its independent phase/resource bound and returned unavailable/null rather than scores. This proves useful accessibility evidence survived the optional Lighthouse failure; it does not establish why the earlier user scan failed, because that version discarded its specific reason. All four hosted report checks (Swedish/English,390/1280px) passed with no horizontal document overflow, no axe violations in the report, private/no-store/noindex headers and no extra scanPOSTs. The final copy follow-up also translates the actual bounded-Lighthouse error seen in this run.

Fresh local validation:387tests passed,9opt-in skips;68Playwright cases passed; production build, TypeScript, ESLint and UI-boundary guard passed. No production release was performed.

## Customer report simplification and Lighthouse headroom (1 December 2026)

Public-page navigation is now bounded to300 requests and15MiB, and the hard Lighthouse worker timeout is30seconds. The byte ceiling, deny-by-default egress, isolated gateway, mutation restrictions, and Sandbox/job deadlines remain in force. This gives complex publishers room beyond the previous200-request/20-second cap without making scan work unbounded.

A fresh hosted Aftonbladet run completed in43.7seconds with191 requests and6.9MiB. Axe found2 rules across18 elements, with2 checks requiring review. Lighthouse completed: Accessibility97, Best Practices96 and SEO88; Performance's score and Total Blocking Time stayed unavailable because that page did not become quiet before Lighthouse's limit. The other four timing metrics and bounded diagnostics were retained. This is a useful partial lab result, not a fully complete PageSpeed-equivalent run.

The visible report now omits passed-rule cards and inventories, repeated totals and per-element copies of the same captured HTML. Each finding shows one representative selector/snippet, its affected-element count, guidance, and source/tool links. The full captured evidence remains in the JSON report. Failed pages no longer print generic untested-scope lists when no page content loaded. Partial-coverage notices use no padded card.

## Follow-up verification (1 December 2026)

- Removed the duplicate severity-count tiles above the per-area finding filters. The regular report view now shows confirmed violations and checks needing review; passed rules remain available only in the downloaded JSON evidence.
- The report browser fixture now includes a Lighthouse result and a passed axe rule. At 1280px and 390px it confirms all four Lighthouse category scores and a metric render, passed-rule inventory and duplicate summary tiles stay hidden, partial-coverage notice has no card padding, the captured-page tool opens without a scan POST, and axe reports no report-page violations.
- A bounded mobile scan of `https://example.com/` on the existing `feat/toolkit-launch` preview completed with Lighthouse scores: Performance 98, Accessibility 96, Best Practices 100, SEO 67. This verifies the hosted engine on that environment; the sample is not a general performance claim.
- The newer `feat/lighthouse-scanner` preview deploys successfully, but its scan API returns 503 because scanner variables are scoped only to `feat/toolkit-launch`. The missing branch-scoped variables are `LEGIBLY_SANDBOX_ENABLED`, `LEGIBLY_SANDBOX_GATEWAY_ORIGIN`, `LEGIBLY_SANDBOX_SNAPSHOT_ID`, `LEGIBLY_SANDBOX_GATEWAY_SECRET`, `WORKER_SECRET`, and `DATABASE_URL`. Vercel exposes the sensitive values as unreadable, so they could not be copied through CLI without re-entering secrets. Production values and deployment were not changed. Before claiming scanner availability on this branch, add the existing values to Preview scope `feat/lighthouse-scanner` through the authorised secret source, then redeploy and repeat a bounded scan.

## Preview configuration unblocked — 2 December 2026

The branch-variable blocker above is resolved using Vercel's included custom environment `scanner-preview`, matched exactly to `feat/lighthouse-scanner`. Metadata-only links reuse the existing Preview secrets without exposing or replacing values. The previous Preview bindings and Production remain intact. Deployment `legibly-1wdltcmwy-henrikhellstromgbgs-projects.vercel.app` runs commit `9e00205`; a bounded hosted mobile scan completed in 19.5 seconds with axe/inspection and Lighthouse Accessibility 96, Best Practices 100, SEO 67. Performance/Speed Index were explicitly unavailable due to Chrome's `NO_SCREENSHOTS`; no complete performance-score claim is made. Configuration, cost allowance, checks, stable URL, and rollback are recorded in `docs/infrastructure-setup.md`.
