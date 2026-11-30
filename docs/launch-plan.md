# Legibly launch plan

Updated 2026-11-29. Current implementation and architecture supersede the initial inspection below: see [implementation-plan.md](implementation-plan.md) and [infrastructure-setup.md](infrastructure-setup.md). Hosted persistence uses the dedicated Neon Postgres database; SQLite is local development only. Commercial pilot/retention criteria below are experiments, not launch prerequisites. Owner: Legibly. Status: implementation in progress; no production deployment or paid launch authorised.

## Outcome and constraints

Build self-service accessibility scanning and monitoring for Swedish small web agencies (ordinary client websites), also useful for site owners. Deliver evidence and practical remediation automatically. Henrik's manual labour is not a dependency. A scan is a bounded observation, never accessibility certification or a legal verdict. Keep the integrated Puppeteer/axe-core engine. No overlays, native app testing, broad regulatory platform, arbitrary authenticated journeys or PDF remediation in the first release.

Preserve the starting dirty tree: CLAUDE.md, next-env.d.ts, docs/compliance-memory-plan.md, legibly-prompt.txt and research/. Compare the supplied draft selectively. Do not deploy, merge, activate ads, send prospect messages, buy infrastructure or enter agreements.

## Evidence from the actual project

- Next.js 16.2.2, React 19, Puppeteer core, axe-core 4.11.2 and Sparticuz Chromium already installed (`package.json`).
- `lib/scanner.ts` runs one public URL at desktop 1280×800 in its initial state. Two browser slots, bounded queue/navigation/deadline and cleanup exist. DNS is checked but browser connections are not pinned: DNS rebinding remains a launch blocker.
- `app/api/scan/route.ts` combines axe and PageSpeed; it currently invents a legal-risk category. `app/results/page.tsx` sells manual audits, retains scores and omits useful scope/evidence. Replace these contracts rather than carry legacy risk fields forward.
- `app/api/debug/route.ts` exposes an unbounded paid-provider request. Remove it. `app/api/request-audit/route.ts` sends manual service promises; retire it without sending mail.
- No accounts, database, durable queue, billing, domain-verification or scheduling integration exists. Resend is available, but configured hosted delivery is unverified.
- Existing deployment documentation targets Vercel; there is no checked-in provisioned database or queue. Local files on Vercel are not a durable monitoring architecture.
- Supplied draft independently passed 5 URL tests + 7 Chrome fixture tests here. Reuse engine helper/fixture ideas and neutral copy, not its entire tree or its legacy risk/score UI.

## Prioritised milestones and acceptance

### 1. Accurate positioning and useful single-page reports

Replace deadline/scare claims, manual sales, universal detection percentages and legal-risk scores. Verify EAA scope, 28 June 2025 applicability, service-provider microenterprise exemption and transitions against official PTS and SFS 2023:254; record source/date. Distinguish failures, inconclusive, passed and untested/failed coverage. Show original/final URL, timestamp, viewport/state, axe version/tags, failed-rule and affected-element counts. Evidence includes selector, escaped HTML, rule/reference and deterministic fix guidance. Downloadable versioned JSON. Keep any performance metric in its own optional section, never infer accessibility/legal compliance from it. Test labels/alt before and after fixes, contrast, ARIA, target sizes, hidden/open states and mobile-only failures. Commit after fresh tests, typecheck, lint and build.

### 2. Bounded multi-page scanning and safe execution

Support axe's available WCAG 2.2 A/AA tags, desktop/mobile viewports and explicit selection. Discover same-origin links/sitemap with strict depth/page/fetch budgets, URL canonicalisation and deduplication; never implicitly scan every discovered page. Public free reports remain one selected page. Preserve per-page errors, blocked/timeout states and coverage gaps. Group repeated rule/component evidence across pages while retaining occurrences.

Use an isolated worker, public-only DNS-pinned egress, GET/HEAD-only browser traffic, no form submissions, no ambient credentials, request/response byte limits and retries. No unrestricted production scanning until the isolation and egress path is tested on the actual host. Close or reject legacy debug routes. Persist public rate/cost budgets; do not trust spoofable forwarding headers unless explicitly configured behind a trusted proxy.

Controlled interaction recipes are a subsequent increment: customers select named safe states (navigation/dialog/accordion/banner) on a verified site, with explicit selectors/expected state/stop point; no arbitrary clicks, purchases or submissions. Until implemented, reports explicitly say initial state only. Keyboard/focus/reflow/text spacing/content: deterministic evidence separate from heuristic warnings and review tasks. Do not add engines or generated dismissals.

### 3. Private monitoring preview and launch hardening

Choose the smallest auditable durable architecture: one Node app, SQLite on a persistent single-host volume, a leased durable jobs table and a separate worker from this repository; an isolated egress gateway is a safety component, not a second scanner product. No new platform dependency for the local preview. This cannot be deployed to ephemeral Vercel storage as-is. Document a persistent-host deployment and backup/restore path; a managed PostgreSQL adapter is an alternative if serverless hosting is retained, not an additional platform to build speculatively.

Add accounts with hashed passwords, opaque expiring hashed sessions, same-origin mutation protection and tenant-scoped access. Verify site ownership via random DNS TXT before recurring crawling. Save selected URLs/configuration, weekly schedules, private reports, finding occurrences and telemetry. Queue leases, bounded retries, crash recovery and idempotent processing. Compare only matching engine/rules/viewport/state and successful page results: failed or missing pages never fix findings. Distinguish new, continuing, reappeared and no-longer-detected. A rule/configuration change starts a new baseline. Meaningful email changes use a durable outbox, consent controls and idempotent provider keys. No email gets sent by development tests. Share scoped report links with high-entropy hashed tokens, expiry and revocation; no public-by-default reports. Retention and deletion remove dependent reports/shares/jobs.

Test tenant isolation, verification, leases/retries/restart recovery, schedule dedupe, failed-page comparisons, engine changes, deletion and expired/revoked shares. Local tests are not hosted proof. Password recovery, verified delivery, host isolation, restore drills and operated scheduler must pass before inviting paying users.

### 4. Monetisation only after monitoring is useful

Prepare a disabled-by-default provider integration. Checkout uses server-owned price IDs and site/page/scan entitlements; never trust a browser amount or plan assertion. Webhooks require raw-body signature/timestamp validation, event idempotency, tenant/customer association and authoritative subscription reconciliation so out-of-order deliveries cannot resurrect cancelled access. Self-service cancellation via provider portal; retain access until paid period end. Test replay, invalid signature, duplicate, out-of-order, cancellation and failed payments in provider test mode before enabling payment. If credentials are missing, identify test gaps and do not claim billing works.

Each milestone updates this document with works/tests/limits and receives a reviewable commit. Continue local reversible implementation without approval handoffs. Stop at a reviewable local preview and explicit external launch gates, never imply untested monitoring/billing/compliance works.

## Pricing hypotheses and hard budgets

Prices below are experiments, excluding VAT, not established willingness to pay. One execution unit = one URL × one viewport × one state. Selected-page limits count unique canonical URLs; budget counts every attempted execution including failures/retries. Two viewports double compute. Additional states consume additional units, never free/unlimited.

| Offer | Proposed allowance | Initial experiment |
|---|---|---|
| Free | 1 page, one viewport, immediate findings/JSON, no email gate; 3 starts per client/hour and 30 free execution units per deployment/day initially | No payment; tune validated rate limits against abuse/false positives |
| Monitor | 1 verified site, 25 selected pages, weekly desktop+mobile, history/changes; 2 additional full runs/month | 199 SEK/month ex VAT |
| Agency | 5 verified sites, 100 selected pages total, weekly desktop+mobile, client sharing and combined dashboard; 2 extra full runs/site/month within a pooled monthly budget | 699 SEK/month ex VAT |

Use a 5-week-month ceiling: Monitor 350 units/month (25×2×7); Agency 1,400 units/month (100×2×7). Failed retries consume the same pool; stop rather than silently bill excess. No unlimited scans. Preview entitlements must not imply subscriptions are available. Billing stays disabled until isolation, hosted reliability and payment-flow verification pass; pilot retention is not a release gate. Later test a one-off multi-page report with the same bounded usage, not a manual service promise.

## Cost assumptions and measurement

Do not present forecasts as facts. Instrument each page/state/viewport: wall time, request count/bytes, browser launch time, timeout/failure, peak/available worker memory, engine/version, units charged and email delivery attempts. Track queue delay separately from execution. Log no report evidence or customer secrets to analytics. Aggregate actual provider invoice spend divided by attempted/successful units each month.

Sensitivity formula: compute SEK/unit = runtime seconds/3600 × measured host SEK/hour / measured effective concurrent throughput. Example assumption only: 15–45 seconds and 0.5–3 SEK/worker-hour gives roughly 0.002–0.038 SEK/unit before storage/network/idle capacity/support. At 350/1,400 units this is ~0.7–13.3 / 2.8–53.2 SEK compute, not total cost. Add actual fixed host cost, persistent storage/backups, email, payment fees, tax administration, failed scans and support. Record p50/p95 per viewport/state and cap worker concurrency at 2 initially. Pause sales if measured variable cost exceeds 20% of ex-VAT receipts or support exceeds 15 min/account/month after onboarding. Do not finalise page limits until at least 500 representative execution units are measured.

## Competition and differentiation

Verified 2026-11-29: Pope Tech offers a free 25-page monthly sample, unlimited rescans, scheduling and progress tracking; its Team50 tier starts US$25/month annually or $30 monthly. AccessibilityChecker Lite lists $89/month/domain monthly or $69 annually for25URLs; Silktide uses sales-led pricing. Exact sources and legal claim mapping are in docs/source-verification.md. Pope Tech's free monitoring is specifically a validation threat: charging less cannot be the proposition. Test Swedish evidence-based fix explanations, a short agency triage queue grouping shared components, repeatable page/viewport scope, client-friendly evidence and change history. Do not promise full WCAG coverage, legal certification or proprietary tests. Do not advertise unavailable features as shipped.

## Acquisition experiments and commercial decision point

Plan only; no prospect contact authorised. Recruit 5–10 Swedish agencies after safe hosted preview gates. Four-week pilot with a one-week onboarding baseline. Track activation (first successful selected-page report), scans attempted/successful, returning agencies/week, verified sites, useful findings triaged, fixes verified by compatible rescans, support minutes and actual cost. Events are first-party aggregate operational data, not advertising tracking.

Experiments: (1) usability sessions with the free scan and 3 real common fixes; (2) a short Swedish guide each on labels/alt/contrast with concrete before/after examples and one relevant scanner link; (3) a contrast checker with WCAG formula, text-size assumptions and limitations; (4) a sourced plain-language EAA scope guide. Single-column readable articles, no generic generated SEO batches, excessive CTAs or unnecessary navigation. Plan Swedish legibly.se / English legibly.eu from one codebase; live checks found both domains on a one.com holding page with invalid HTTPS certificates; fix DNS/TLS before launch. Canonical/hreflang must map equivalent translated pages; do not duplicate English across both domains. Preview/dev pages noindex, unknown hosts no cross-domain indexing claims.

Decision after 4 weeks and at least 5 activated agencies: aim ≥95% scan completion on supported public pages, ≥3 agencies returning in at least 3 weeks, ≥2 adding a second site, ≥3 verified fixes/rescans and ≥2 willing to pay the stated experimental price (then test actual payment). Target p95 queue-to-report <5 minutes for a 25-page two-viewport run on provisioned capacity; ≥99% scheduled-job dedupe and no cross-tenant exposure. These are acceptance targets, not current results. If return use or actual paid conversion fails, interview non-returners and reconsider the offer before expanding features. Do not use guide traffic as evidence of monitoring demand.

## Advertising and other revenue

No activation authorised. Later assess clearly labelled direct sponsorships on public guides/tools, display ads after meaningful traffic, optional transparently disclosed specialist referrals, and a one-off bounded report experiment. Never put ads in private reports/findings/paid dashboard or let payments influence findings. No assumed ad-financed early scanner.

Sensitivity only: pageviews/1000 × assumed 20–100 SEK page RPM. At 5,000 views = 100–500 SEK/month; at 50,000 = 1,000–5,000 SEK/month. No claim about expected traffic, fill rate or earnings. Evaluate consent/UX cost before adding third-party advertising scripts.

## Paid-launch gate checklist

- [ ] Hosted Chromium under real isolation/egress restrictions; private targets, redirects and rebinding adversarial tests pass.
- [ ] Durable persistent storage/backup restore; scheduler and worker restart/retry/lease recovery verified on host.
- [ ] Cross-tenant privacy, private evidence access, sharing expiry/revoke, retention/deletion verified.
- [ ] Domain verification before any recurring crawl; selected-page and per-account execution budgets enforced.
- [ ] Email delivery/opt-out/idempotency validated in provider test environment; no manual-review gate.
- [ ] Payment test mode checkout, signatures/replays/out-of-order events, entitlements, cancellation, failed payments verified.
- [ ] Mobile/keyboard usability and accessibility of Legibly tested; legal wording checked against current official sources.
- [ ] Domain languages/canonicals/hreflang verified; preview not indexable; no misleading score/compliance claims.
- [ ] Pilot return use and willingness to pay criteria met; real costs measured before allowances finalised.

## Delivery evidence log

- Planning: inspected current repo and dirty state, compared draft without copying its tree; 12 draft tests independently passed in installed Chrome. Launch blockers above are explicit. Source verification and implementation follow this initial plan commit.

- Source verification: official statute/PTS checked; statute controls microenterprise boundary where overview wording is simplified. Competitor and domain observations recorded in docs/source-verification.md.

### Milestone 1 delivered locally

Neutral Swedish/English host-based homepage and metadata, sourced legal scope, retired manual audit/debug endpoints, supported axe WCAG2.2 tags, scoped evidence-rich reports with separate review/passed/untested outcomes and JSON export. Reused draft engine helper/fixtures selectively; removed legacy score/risk contract. Added focused Swedish guide examples and a deterministic contrast tool. 20 engine/report/contrast tests passed with real Chrome; production build and TypeScript passed; full ESLint passed with zero warnings. Fresh390px browser test covered direct/queued report handling, scope/evidence/review/pass sections and JSON download with no horizontal overflow or browser exceptions. Known limits: initial states only; no whole-site/legal certification; domains/TLS and hosted execution not verified. Network hardening and monitoring follow next.

### Milestone 2 engine/discovery boundary delivered locally

Same-origin sitemap/internal-link discovery, canonical URL/loop/action filtering, robots handling, explicit page/viewport limits, retained failed/partial slots and grouped rule evidence are implemented. Remote browser contexts, GET/HEAD-only traffic, private-network redirect/rebinding defenses at the pinned gateway, request/byte/time budgets and production fail-closed configuration are implemented.32 targeted discovery/batch/network/real-Chrome-gateway tests passed; fresh full production build, TypeScript and lint pass. Selection UI is integrated in the monitoring workspace next. `docker compose config` validates the prepared topology; Docker CLI is present but daemon unavailable, so container execution/host egress isolation are NOT verified. Interaction recipes and deterministic keyboard/focus/reflow/text-spacing checks remain future increments; this preview explicitly reports initial-state coverage only.

### Milestone 3 local monitoring preview (hosted launch gate remains open)

Accounts/scrypt sessions, domain-verification tokens, explicit page selection, desktop/mobile jobs, persistent queue leases/recovery/retry ceilings, weekly scheduling, private history, grouped comparisons/count deltas, report sharing/revocation and retention/deletion now exist in one repository. A first baseline is distinct from a website regression; engine changes start a baseline; failed/inconclusive/missing scopes cannot clear previous findings. Free requests have pre-DNS rate limits and deployment spend units. Email verification is separate from consent; durable meaningful-change outbox/provider adapter is prepared and sends nothing by default. UI shows affected-count deltas instead of hiding them as unchanged recurring rules.

Fresh real local evidence: registration/sitecreation/selected-page updates, ownership/opt-in guards, signed-out privacy and deletion all passed through actual Next routes in Chrome at390px with visible keyboard focus. A public mobile job passed API→SQLite→separate worker→Chrome→private capability result with engine4.11.2,10passed and1inconclusive checks; no compliance verdict. Unit tests exercise scheduling/retries/restart, tenant isolation, token expiry/replay/revoke, email verification/outbox and conservative comparisons. SQLite bundling was tested through the app and corrected to a static built-in import. No external email was sent, no real domain was claimed, and no customer/provider subscription was created.

Known launch gaps: actual persistent-host/SQLite runtime support and restore drill; Docker/host egress isolation; hosted scheduled execution and email provider acceptance/idempotency/opt-out; password recovery and team membership; approved interaction recipes; complete English private-workspace UI. Both domains still need DNS/TLS configuration. Pilot proposal assumes temporary agency allowances and a four-week evaluation period provisioned server-side; the current self-service local preview is14days/one site, so do not promise the full pilot offer before provisioning it. None of these gaps is hidden behind a personal review promise.

Final local usability check: homepage, signed-out workspace, guides and contrast tool each passed supported axe rules at390px with visible keyboard focus and zero viewport overflow. Host-based Swedish/English metadata/canonicals and preview noindex were verified with independent HTTP connections. Fixed a loopback hostname/origin mismatch found by real API checks; the same-origin guard now uses the actual Host without trusting forwarding headers. All five initial reviewer findings were independently rechecked and approved after fixes.

### Milestone 4 billing preparation, deliberately not activated

Disabled-by-default Stripe REST adapters now cover server-owned Checkout/portal settings, raw-body signature/timestamp checks, duplicate-event claims, retry release, current-subscription reconciliation, customer/account association and cancellation/failed-payment entitlement decisions.9 injected-transport tests pass. They send no requests to Stripe. Durable atomic webhook/event storage and per-subscription reconciliation serialization are specified but not wired; there are no checkout/webhook routes or payment buttons. Missing actual provider setup/test-mode evidence and hosted monitoring gates prevent activation. Self-service cancellation is prepared through the provider portal adapter, not claimed operational. See docs/billing-readiness.md for exact remaining work.

## Current review checkpoint

| Area | Evidence/status | Remaining gate |
|---|---|---|
| Plan, pricing, costs, acquisition/ads | Written before implementation, sources verified, scenarios explicitly hypothetical | Pilot recruitment/contact not authorised; measure real costs and willingness to pay |
| Accurate reports | Real Chrome fixtures, scoped evidence/review/pass/failed outcomes, JSON; M1 committed | No legal certification or full WCAG coverage |
| Multi-page engine | Bounded discovery/selection, two viewports, real gateway/browser adversarial fixtures | Approved state recipes and host/container isolation execution |
| Monitoring | Real local API/account/queue/worker/report flow and privacy/lease/history fixtures; M3 committed | Persistent host, backup restore, operated scheduling, delivery and account recovery |
| Billing |9 isolated adapter tests, disabled preparation only | Durable provider event adapter + serialization + actual provider test-mode flows |
| Domains/languages | Swedish/English public surfaces and host metadata verified locally, noindex default | Current parking/TLS configuration needs external changes before launch |

Final combined local suite:100 tests passed with real Chrome engine/gateway cases; fresh production build and TypeScript passed; lint passed without warnings. Mobile390px checks on homepage, workspace, guide and contrast tool found zero supported axe violations, no viewport overflow and visible keyboard focus. These are scoped local checks, not a guarantee of accessibility or hosted safety. Docker compose syntax checked; Docker daemon/hosted topology was unavailable. Node SQLite's experimental/version-sensitive runtime warning remains documented. No production deploy/merge, external email, payment, advertising activation, prospect contact or partner agreement occurred. Original unrelated changes remain excluded from implementation commits.
