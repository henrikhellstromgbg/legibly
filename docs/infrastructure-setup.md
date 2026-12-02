# Infrastructure setup and cutover record

Updated 29 November 2026. **The owner authorised push, production deployment and the prepared domain cutover in this session.** The release uses the existing Vercel Pro and Neon accounts. Do not upgrade plans, change nameservers, cancel subscriptions or activate live billing. Earlier preparation records below describe the before-state; the release record at the end takes precedence.

## Before state and evidence

The source repository is [henrikhellstromgbg/legibly](https://github.com/henrikhellstromgbg/legibly), public, with production branch `main`. Work is on `feat/toolkit-launch`; the recorded starting commit was `47758fc`. Existing local edits and draft/research files must be preserved. No remote was replaced. The physical project directory is `/Users/henrikhellstrom/sites/legibly` (the supplied `Sites` path resolves there).

Authenticated Vercel CLI 50.32.3 identified the existing team `henrikhellstromgbgs-projects` (`team_vQjjKcBLXUG8w59wwNUe6rJt`) and project `legibly` (`prj_TbRsLvng8vNXbj4DetXZtiCdh33D`). The team already has Pro. There was no local `.vercel` linkage before setup; the project is now linked locally to those exact IDs. Do not create another project.

The existing production address is <https://legibly-eight.vercel.app>. Recorded settings: Next.js, project root, Node 24.x, framework-default build/install commands, Fluid Compute enabled, function region `iad1`, standard elastic build machine with 4 cores/8 GB, GitHub integration and `main` production branch. Vercel Authentication protection was `all_except_custom_domains`; retain protection for previews. No protection bypass was configured at the initial read. Local `vercel.json` now specifies `npm ci --ignore-scripts`, `npm run build`, 180-second API functions and disabled automatic deployment of `main`. The toolkit preview built successfully with Node 24 and Next 16.4.6. Preview functions are configured for `fra1`, next to the Neon database and Sandbox. Build execution remains in `iad1`; build and function regions are different settings.

Authoritative NS and SOA queries establish that **one.com currently operates DNS for both domains**: `ns01.one.com` and `ns02.one.com`. Registration alone was not used to infer this. All four apex/www names had A `46.30.211.38`, TTL 600; no website AAAA or CNAME was observed. HTTP root pages returned one.com parking with no redirect; a path/query probe returned 404. HTTPS hostname validation failed on all four names because the presented certificate covered one.com, not Legibly. No established canonical www site was observed.

Evidence files:

- [dns-before-state.json](dns-before-state.json): queries to both authoritative servers, Cloudflare and Google, website responses and certificate checks. This is a bounded public lookup, **not a complete zone backup**.
- [dns-provider-zone.json](dns-provider-zone.json): authenticated read-only one.com custom/service-record inventory for both domains. It includes all records those endpoints returned, with no exposed pagination, but is not a formal zone export or guarantee about provider-internal records. No DNS mutations were performed.
- [vercel-domain-configuration.json](vercel-domain-configuration.json): authenticated project attachments and domain-specific DNS recommendations.
- [email-provider-state.json](email-provider-state.json): existing Resend domain verification, without sending email.

The one.com console showed Domain only subscriptions, service parking records and no custom forwarding records. The Swedish redirect tab offered an upgrade rather than an active forwarding rule. Do not buy forwarding or substitute it for application hosting. Provider navigation briefly selected an unrelated domain during inspection; future writes must recheck the exact domain and record before saving.

## Domains and exact DNS changes

Both apex names and both www names are attached to the existing Vercel project. Vercel reports ownership verified. Each www attachment has a 308 redirect to its corresponding apex; neither apex redirects to the other language. Ownership verification does **not** mean authoritative DNS or certificates are ready: Vercel reported the website configuration as misconfigured before cutover; the current release status is recorded below.

The values below are the rank-1 recommendations actually returned for these domains, not generic Vercel examples. At cutover, refresh the recommendations and one.com inventory before applying. Keep one.com's existing nameservers. Use TTL 600 for website records where the provider permits it; if its custom-record minimum differs, record the actual saved TTL rather than claiming 600.

| Domain | Record name | Type | Existing value | Proposed value | TTL | Reason | Rollback value | Applied / verified |
|---|---|---|---|---|---|---|---|---|
| legibly.se | @ | A RRset | 46.30.211.38 | 216.150.1.1 and 216.150.16.1 | 600 proposed; 600 before | Swedish apex hosting | Restore only 46.30.211.38, TTL 600 | Applied; DNS/TLS verified in dated cutover record |
| legibly.se | www | A | 46.30.211.38 | Remove conflicting A when adding CNAME below | 600 before | CNAME cannot coexist with A | Restore 46.30.211.38, TTL 600 | Applied; DNS/TLS verified in dated cutover record |
| legibly.se | www | CNAME | Absent | a9db790bf7b6ce11.vercel-dns-017.com. | 600 proposed | Vercel www endpoint; 308 to Swedish apex | Remove this new CNAME | Applied; DNS/TLS verified in dated cutover record |
| legibly.eu | @ | A RRset | 46.30.211.38 | 216.150.1.1 and 216.150.16.1 | 600 proposed; 600 before | English apex hosting | Restore only 46.30.211.38, TTL 600 | Applied; DNS/TLS verified in dated cutover record |
| legibly.eu | www | A | 46.30.211.38 | Remove conflicting A when adding CNAME below | 600 before | CNAME cannot coexist with A | Restore 46.30.211.38, TTL 600 | Applied; DNS/TLS verified in dated cutover record |
| legibly.eu | www | CNAME | Absent | a9db790bf7b6ce11.vercel-dns-017.com. | 600 proposed | Vercel www endpoint; 308 to English apex | Remove this new CNAME | Applied; DNS/TLS verified in dated cutover record |

No additional ownership TXT is currently requested: all four attachments are already verified. Do not invent one. No conflicting website AAAA appeared in the before-state; recheck immediately before saving. No CAA was returned by the sampled queries or visible provider inventory. If issuance fails, inspect actual CAA and Vercel's error before adding or changing anything. Leave unrelated records, subdomains and wildcard configuration untouched. Vercel DNS commands cannot change these one.com-hosted zones.

## Email preservation

Both apexes have null MX `0 .` (observed TTL 300), which must stay unchanged. The existing transactional sender uses `legibly.se` through Resend in `eu-west-1`; Resend reports it verified. Preserve these records exactly:

| Host | Type | Existing value | TTL |
|---|---|---|---|
| send.legibly.se | MX | 10 feedback-smtp.eu-west-1.amazonses.com. | 3600 |
| send.legibly.se | TXT | v=spf1 include:amazonses.com ~all | 3600 |
| resend._domainkey.legibly.se | TXT | Existing public DKIM key in provider inventory | 3600 |

No apex SPF or DMARC was observed; that does not authorise adding, weakening or replacing policy. Do not create a second SPF record at one hostname. Keep one.com subscriptions because DNS and other services may depend on them. No customer or external test email was sent. Before testing delivery, identify an owner-approved recipient and confirm the configured sender. The English site can use the same verified sender without pretending that cookies or sender verification span both domains.

## Application, languages and indexing

One Next.js 16 codebase serves both sites. `proxy.ts` and `lib/hosts.ts` derive public locale from exact allowed Host values, remove forwarded-host hints and reject unknown hosts. Intended public behaviour is Swedish at `https://legibly.se`, English at `https://legibly.eu`, and permanent www/HTTP redirects preserving path and query. The .eu site must not redirect wholesale to .se. Locale metadata, actual translated equivalents, canonical links, language switching, sitemap origins and cache behaviour must be tested against the final deployment.

Preview and generic vercel.app hosts must remain nonindexable. Indexing is opt-in through `LEGIBLY_INDEXABLE` and `LEGIBLY_PUBLIC_DOMAINS_READY`, with production-only checks. Keep those disabled until the corresponding public domain works. Private API, account, result and share responses must use private/no-store controls. Host-dependent page rendering and platform cache separation require hosted verification, not only a `Vary` header.

Authentication currently uses host-scoped session cookies. A session established on .se is not automatically available on .eu. Test registration, login, verification and logout independently on both domains; shared cross-domain login is not yet claimed. Verify any configured origin against both callback/verification flows. Live billing and production payment webhooks are not activated.

## Durable database and scanner execution

The owner authorised a separate Legibly Neon project within the existing account. The new Launch project is `falling-sound-23207518`, region `eu-central-1`. Production/main uses database `legibly`, role `legibly_production`. Isolated preview branch `br-dark-meadow-bgs6fixy` uses database and role `legibly_preview`. Endpoints are configured at 0.25 CU with 300-second autosuspend. Environment URLs and role passwords must never appear here. Preview migrations and real Postgres integration passed: 13 tests include tenant filtering, concurrent budgets, exact byte reservation release and resumable evidence. Production schema migration subsequently passed during this release. Backup/restore verification remains a paid-monitoring launch gate; no customer data was imported.

Vercel is the intended web and coordinating-function host; Neon stores accounts, reports, quotas and durable jobs. Existing local SQLite is not a hosted persistence solution. The asynchronous Postgres repository is implemented and independently integration-tested against the isolated preview database. Local SQLite data was preserved; it was not copied into Neon.

The isolated scanner adapter is being prepared using `@vercel/sandbox`. Its current source specifies one page/viewport per invocation, durable checkpoints, renewable leases, a 180-second coordinating function and a secret-free browser VM with a 100-second lifetime, two vCPUs, no exposed ports and cleanup in `finally`. A prepared snapshot contains Chromium/Puppeteer/axe; verify its executable, source tracing, dependency versions and output limits in a real hosted run.

The VM network policy allows only the exact HTTPS gateway hostname and the dedicated gateway path, with a rejection fallback. Browser GET/HEAD requests are fetched through an authenticated, bounded gateway that validates public addresses, pins DNS and checks redirects. Customer pages must not receive Neon or gateway signing secrets. Do not replace this with wildcard Sandbox egress: domain-less traffic can bypass wildcard forwarding, and broad CIDR allowances bypass domain rules. TLS trust and network bypass tests are required.

**Real Sandbox/gateway tests passed.** Desktop example.com completed in 3,414 ms and mobile in 2,436 ms, each with two requests/2,540 bytes, ten passed rules and one inconclusive check; inventories were captured. A metadata-IP target failed with zero transferred bytes. These times measure scanner execution, not total billable duration or full queue latency. All corresponding VMs were stopped. Direct public/IP traffic, metadata access, wrong gateway paths and methods were denied; exact HTTPS POST forwarding and TLS trust were tested. No TLS validation was disabled. Native policy forces the gateway Host to prevent domain fronting, and injects the protection bypass outside the VM. A fresh default browser context is necessary because serverless single-process Chromium cannot create incognito targets; each unit has a fresh VM/browser and no inherited customer state. No additional hosting provider is required for the tested bounded units. Preview scanning can now be enabled, the coordinating-function tests also passed as recorded below. No production recurring scan schedule is enabled by this document. Durable draining, job authentication, entitlements, retry bounds and quotas must work before enabling paid scheduled work; do not launch long crawls in a public request.

## Environment inventory and separation

Record names only. Local names observed at the initial inspection were `GOOGLE_PSI_API_KEY`, `RESEND_API_KEY` and legacy `SCANNER_URL`; the latter must not revive the separate scanner service. Local presence is not evidence that a value exists in Vercel.

| Purpose | Names | Required handling / status |
|---|---|---|
| Persistence | DATABASE_URL | Different preview and production Neon credentials; server-side only; separate sensitive preview and production bindings configured; current production deployment was not rebuilt |
| Sandbox execution | LEGIBLY_SANDBOX_ENABLED, LEGIBLY_SANDBOX_SNAPSHOT_ID, LEGIBLY_SANDBOX_GATEWAY_ORIGIN, LEGIBLY_SANDBOX_GATEWAY_SECRET | Branch-specific preview configuration prepared and now enabled after real VM/gateway verification; production configuration is prepared with scanner and URL-tool flags disabled; signing secret remains server-side |
| Worker authentication | WORKER_SECRET, CRON_SECRET | Private strong credentials; no public unauthenticated drainer |
| Protected preview automation | VERCEL_AUTOMATION_BYPASS_SECRET | New named automation-bypass key added without removing existing keys; branch-specific sensitive env; native firewall only, never VM input or page content |
| Indexing and hosts | LEGIBLY_INDEXABLE, LEGIBLY_PUBLIC_DOMAINS_READY, LEGIBLY_PREVIEW_HOSTS, LEGIBLY_ORIGIN | Indexing off until domain checks pass; exact host/origin allowlists |
| Transactional email | RESEND_API_KEY, LEGIBLY_EMAIL_FROM | Existing authorised Resend setup; environment binding and owner-only delivery test pending |
| Other optional tools | GOOGLE_PSI_API_KEY | Missing optional credentials must not disable independent free tools |

`VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_ENV` and `VERCEL_PROJECT_ID` are platform metadata. No private key belongs in a `NEXT_PUBLIC` variable. The local-worker variables `BROWSER_CDP_URL`, `SCAN_EGRESS_PROXY_URL` and `LEGIBLY_WORKER_ISOLATED` describe the older isolation boundary, not a substitute for hosted Sandbox verification.

## Costs and controls

Reuse the existing Pro plan; no plan upgrade or additional host is required by the design. Its existing subscription cost is unchanged, while Functions, Sandbox, bandwidth and Neon incur metered usage. Confirm the actual invoice and spend settings rather than treating account credits as free capacity reserved for Legibly.

Official pricing checked 29 November 2026: Sandbox Pro default `iad1` rates are $0.128 per active CPU-hour, $0.0212 per GB-hour, $0.60 per million creations and $0.08 per GB-month of snapshots. Memory has a one-minute minimum; Pro's shared $20 monthly credit applies before overage. At those example rates, one fully busy minute with two vCPUs and 4 GB costs about $0.00568, excluding the coordinator, database and transfer. This is a sensitivity calculation, not a measured scan cost. Current adapter region is `fra1`; confirm its regional tariff before using the example as a budget. Stop VMs promptly and remove obsolete snapshots under an agreed retention policy.

Neon Launch currently lists $0.106 per CU-hour and $0.35 per GB-month of database storage. One 0.25-CU endpoint active continuously for 730 hours would be about $19.35 compute; two would be $38.69, before storage/history/transfer and other charges. Autosuspend reduces this only when idle; frequent polling can keep it awake. The listed typical spend is not a fixed monthly commitment. Measure actual compute active time, job wakeups, gateway bytes, per-page CPU/memory duration, viewport/state multiplication, retries and snapshot storage before setting final allowances. Do not silently increase limits or provision paid cron work.

## Preview validation and cutover gate

First toolkit preview: <https://legibly-p5kclqu8d-henrikhellstromgbgs-projects.vercel.app>, deployment `dpl_7emtkHhUW5dY33FyXrwYdnCzFGqh`, source `8802b6c`. Final enabled-scanner candidate: <https://legibly-1ciwrlp2c-henrikhellstromgbgs-projects.vercel.app>, deployment `dpl_GJVeVLUsbCEcPCojdTXszUx2S2ZW`, source `ea2e7c2`. The branch alias points to this preview. Vercel inspect confirms Ready and Functions in fra1. The existing production URL above is not a verified release candidate. Before requesting the single final cutover approval, record the immutable deployment and commit, exact environment scopes, build/tests, desktop/mobile checks, both locales, metadata and internal links, successful hosted scan, blocked/private/redirect/failure cases, quota behaviour, VM cleanup and Neon persistence/lease results. Record any incomplete product or legal-copy checks explicitly.

The reviewable cutover consists of promoting that exact verified deployment, changing only the six table rows at one.com, preserving email and nameservers, then checking both authoritative servers and at least `1.1.1.1` and `8.8.8.8`. Test valid HTTPS on all four names, HTTP/HTTPS and www/apex path/query preservation, no redirect loops/chains beyond unavoidable platform handling, language/cache separation, production robots/canonical/hreflang/sitemaps and one bounded production scan. Recompare provider email records. DNS caching may delay agreement; report pending propagation without repeated conflicting writes.

Current status: domain attachments and www redirect configuration prepared; website DNS unchanged; public certificates still fail as recorded in the before-state. Database preview migrations and real isolated VM/gateway scans passed. Final coordinating-function and browser acceptance evidence is recorded below as it completes. Production release approval has not been requested because technical preparation is incomplete. Commercial validation or manual Henrik audits are not launch prerequisites.

## Rollback

Before cutover, refresh the provider-visible inventory and record the current production deployment ID/URL using current CLI help. If deployment health fails, restore that recorded deployment through Vercel rollback/promotion tooling. Keep the repository, project and domain registrations intact.

If DNS cutover fails, remove only the new www CNAMEs, restore each www A `46.30.211.38` with TTL 600, and replace each apex's new A RRset with only `46.30.211.38`, TTL 600. Restore the one.com service-record state if custom overrides were used. This restores the former parking behaviour, including its pre-existing certificate limitation; it is not a working application fallback. Do not reset the zone, change NS or touch MX/SPF/DKIM/DMARC. Remove a new verification record only if this setup created it and it is no longer required.

Disable indexing and new job intake if necessary. Stop any newly enabled scheduler and active scan VMs; preserve Neon data and job/report history for diagnosis. Use migration-specific recovery rather than dropping the database or reverting unrelated schema. Restore only settings this setup changed from the recorded before-state; never overwrite unrelated secrets. After rollback, check authoritative DNS, both public resolvers and preserved email records. Record the observed failure and any cached DNS that still points to Vercel.

## Official references

- [Vercel custom domain setup](https://vercel.com/docs/domains/set-up-custom-domain) and [adding domains](https://vercel.com/docs/domains/working-with-domains/add-a-domain).
- [one.com DNS administration](https://help.one.com/hc/en-us/articles/115005595925-Manage-your-DNS-settings).
- [Sandbox firewall](https://vercel.com/docs/sandbox/concepts/firewall), [security](https://vercel.com/docs/sandbox/concepts/security), [images](https://vercel.com/docs/sandbox/concepts/images) and [pricing](https://vercel.com/docs/sandbox/pricing).
- [Neon pricing](https://neon.com/pricing).


## Verification record, 29 November 2026

- Next 16.4.6 production build, full TypeScript and ESLint passed. Full suite passed 247 tests with one opt-in Neon integration skipped; that integration separately passed all 13 tests against the dedicated preview database. Later targeted tests are recorded with the final candidate.
- Local browser verification: 92 localized routes returned 200 at 390 px; 26 article axe runs and 340 internal article links/anchors passed; no horizontal overflow. Notes use an accessible note role rather than a nested landmark.
- Hosted first preview: Swedish and English HTML languages correct, tools and article indexes 200, noindex on every probe; robots disallows all and sitemap has no entries. Forged forwarded-host/language hints did not change Swedish selection. Unauthenticated worker and gateway requests return 401. Legacy debug/manual-audit routes do not expose working endpoints.
- API source tracing includes all six trusted scanner files. Local scan-function trace is approximately 4.08 MiB/141 files with no Sparticuz binary; Chromium lives in the isolated snapshot, not the coordinating Function bundle.
- Prepared snapshot `snap_jRrYoOl0FIoBnOf5fZ9Bs8dpwN5a`, region fra1, size 1,103,190,963 bytes; expires 29 December 2026. Rotate/rebuild before expiry and re-run launch/isolation tests. Runtime Node 24.22.3, Puppeteer 24.40.0, Chromium package 143.0.4 and axe 4.11.2. The nonsecret VM flag `VERCEL=1` enables its packaged AL2023 shared libraries.
- A deny-all VM fixture independently detected a missing label (one failed rule) and its corrected label (zero failed rules). Native network tests found no control-plane/secret/database variables in the VM; exact gateway POST reached its origin, wrong methods/paths returned native 403, metadata/private and direct public traffic failed.
- Concurrent gateway reservation check: sixteen simultaneous 1 MiB responses open only fifteen upstream requests under the 15 MiB cap. Successful small responses release unused reservations; failed requests retain conservative reservations. The request limit is now 300 and each response is at most 1 MiB, with short deadlines.
- Partial resource coverage suppresses disappearing-finding and reduced-count claims; observed regressions remain visible. Recovery uses a compatible complete baseline.
- Security patches removed all critical npm findings. Six high advisory rollups remain in unused Puppeteer browser-download/archive/FTP and BiDi paths. The active scanner uses supplied Chromium/CDP; no forced major upgrade was used.

Recurring dispatch is prepared in `deployment/vercel-cron.example.json` and documented in `deployment/README.md`, deliberately not activated. The authenticated GET worker prunes retention and drains one page/viewport. Automatic monitoring cannot be claimed until the schedule is enabled and observed; initial `after` wakeups do not drain an entire multi-page job. Email outbox delivery remains disabled and is not run by this dispatcher.

Preview environment names configured specifically for `feat/toolkit-launch`: `DATABASE_URL`, `LEGIBLY_SANDBOX_SNAPSHOT_ID`, `LEGIBLY_SANDBOX_GATEWAY_ORIGIN`, `LEGIBLY_SANDBOX_GATEWAY_SECRET`, `LEGIBLY_SANDBOX_ENABLED`, `LEGIBLY_URL_TOOLS_ENABLED`, `WORKER_SECRET`, `VERCEL_AUTOMATION_BYPASS_SECRET`, `LEGIBLY_INDEXABLE`, `LEGIBLY_EMAIL_DELIVERY_ENABLED`, `BILLING_ENABLED`, `BILLING_LAUNCH_VERIFIED`. Separate production `DATABASE_URL`, gateway signing secret and worker secret have now been installed for the next authorised build, along with snapshot/gateway configuration. Production scanner, website-tool and indexing flags remain disabled. Production database migration has not been run. Existing environment values were not printed or changed; no current production deployment was rebuilt. Preview email/billing/indexing stay disabled.

Production release must build with the separate production Neon credentials and appropriate production gateway configuration. Do not promote an artifact containing preview credentials. Keep indexing off until both public DNS/TLS behaviours pass; then opt in the ready domains. Production DB backup/restore, account recovery, owner-approved email delivery, real scheduler runs and provider test billing remain required before selling monitoring; they do not block reviewing the free-tool preview.


## Final preview acceptance and concrete cutover proposal

Candidate: `ea2e7c2`, tested immutable deployment `dpl_GJVeVLUsbCEcPCojdTXszUx2S2ZW` at <https://legibly-1ciwrlp2c-henrikhellstromgbgs-projects.vercel.app>. Later documentation-only commits do not change its deployed code. Do not promote its preview environment: the authorised production release must build this code with the separately prepared production database and gateway configuration.

Fresh hosted evidence:

- Actual public API -> durable Neon job -> coordinating Function -> Sandbox -> fetch gateway -> saved report completed on desktop in 9,973 ms and mobile in 9,269 ms. Both returned ten passed rules, one check requiring review, zero automated violations and complete resource coverage. This is bounded evidence on example.com, not a compliance finding.
- An intentionally missing example.com path produced a saved failed page, zero passed checks and no invented accessibility result in 7,523 ms. Metadata-IP submission was rejected at the public API with 400 before enqueueing.
- An explicit two-viewport fixture in the isolated preview database completed across two separate authenticated requests: GET left one checkpoint and a queued job; POST resumed the second unit and saved a completed report. The fixture was deleted afterward. This verifies durable dispatch, not an activated recurring schedule.
- A real mobile browser clicked the scan button, made exactly one start request and displayed the resulting report, review checks and passed checks. Axe found no violations and no horizontal overflow. The three earlier API fixtures' shared hourly test allowance was reset in the isolated preview only; the daily processing-cost counter was not reset. This did not change quota code or production data.
- Hosted pages were checked at 390 and 1280 px: homepage, directory, word counter, contrast tool and guide index all returned 200 with correct language, no tested axe violations and no horizontal overflow. The first keyboard target was the visible skip link. Entering private test text made no input-bearing network request.
- Main and preview Neon endpoints are both explicitly 0.25 CU with 300-second autosuspend. Main originally used timeout 0 (plan default, not disabled); it is now explicit. No plan was upgraded.
- Final authoritative/public-resolver spot checks still return one.com parking A 46.30.211.38 for the four names. Null MX and the Resend sending MX/SPF remain unchanged. No DNS cutover was applied, and no email was sent.

Originally prepared cutover procedure (owner approval subsequently received):

1. Keep `main` automatic production deployment disabled. Build the verified candidate with the prepared production environment, preserving the previous production deployment `dpl_gF8PhkpBgtyHatscyb5rRx7mKmve` as rollback. Keep billing, email delivery, recurring monitoring and indexing off.
2. Apply only the six reviewed DNS table rows at one.com. Preserve NS, null MX, Resend MX/SPF/DKIM and unrelated records. No ownership TXT is currently needed.
3. Confirm authoritative DNS, Cloudflare and Google, Vercel domain validation and certificates for all four names. Check HTTP/HTTPS, www/apex, both languages, path/query preservation, canonical/hreflang/sitemaps and cache separation. Pending cached DNS is not success and must not trigger conflicting edits.
4. Enable the production scanner for one bounded owner check once its gateway hostname resolves correctly. Run the same successful/failure and private-network smoke checks with production credentials. Only then enable public website-tool cards. This may require a second build; do not expose an enabled button while its backend is disabled.
5. Opt in indexing for domains only after their public behaviour passes. Preserve preview/deployment noindex and protection. The free local tools and guides need no API credentials.
6. Record the production deployment ID, final DNS/TLS results and email comparison, or use the rollback procedure above. Paid monitoring, scheduled work, delivery and billing retain their own operational test gates; no commercial-validation or personal-audit gate is added.

No new hosting subscription is needed for this tested architecture. Existing Pro/Launch subscriptions continue; Functions, short-lived Sandbox compute/snapshot storage, transfer and the dedicated Neon endpoint are metered. The earlier cost scenarios remain assumptions until the invoice/usage export provides actual billed CPU and transfer. Automatic schedules and paid limits must be measured before being enabled. The prepared snapshot expires on 29 December 2026 and must be renewed before a later release.


Failure-path hardening after candidate acceptance: hosted public infrastructure failures now become terminal safe errors immediately, rather than leaving visitors polling a retry without an active dispatcher. Private monitoring retains bounded retries for the prepared durable dispatcher. Forty targeted tests ran: 39 passed and the opt-in Neon test was separately verified. TypeScript and full ESLint passed. A final protected preview of this change is recorded below once ready. Hard coordinator termination still requires a dispatcher for crash recovery; it remains a production scheduling/operations gate, not a claim of automatic monitoring today.


### Final review candidate

The final protected deployment is **[legibly-3tb954kbo](https://legibly-3tb954kbo-henrikhellstromgbgs-projects.vercel.app)**, deployment `dpl_F6aSFmJWNd1gok7b2TzuSE1WVGs3`, application source `97d79aa`. Build passed on Vercel. A fresh desktop scan through its public API/coordinator completed in 9,895 ms with correct persisted scope, ten passed checks and one review check; metadata targets still returned 400. The browser/mobile and multi-unit evidence above applies to the same code plus the final terminal-error hardening. Documentation and test-only commits after this source do not change runtime behaviour.

Final local checks: **249 passed, zero failed, one opt-in integration skipped** out of 250. The opt-in Neon file independently passed **14/14** against the actual preview database. TypeScript and ESLint passed. A full-suite rerun exposed unrelated Chrome background Google traffic in the local TLS fixture: its fake DNS resolver had answered for every hostname. It now resolves only the explicit fixture domains, preserving strict mutation assertions while rejecting browser background services. The final full suite passed after this fixture correction; production network policy was not relaxed.

Draft review: https://github.com/henrikhellstromgbg/legibly/pull/1. Nothing was merged. All 18 Sandbox sessions observed at final inspection were stopped; no browser VM was left running.

The production cutover must use this final runtime candidate instead of the earlier `ea2e7c2` artifact. Before enabling production public job intake, activate the prepared authenticated recovery dispatcher during the authorised release and observe its calls; keep weekly monitoring intake disabled. This closes the hard-termination recovery gap without advertising scheduled paid monitoring. Configure `CRON_SECRET` securely during that release; it is not currently installed and the cron remains inactive. At one call/minute the dispatcher creates approximately 43,800 Function invocations per 30.4-day month and can keep production Neon awake (approximately $19.35/month at 0.25 CU before storage/other usage). This is shared product infrastructure, not a per-customer fee; reconcile it with the actual regional invoice. No automatic recurring research, billing or outbound-email task is added.

## Scanner-first and control refinement preview

The owner subsequently requested that the scanner lead the site and related tools operate on the audit, then requested consistent control alignment and broader language support. The review candidate is now **https://legibly-phcqjetv4-henrikhellstromgbgs-projects.vercel.app**, deployment `dpl_5bXNaigsXiDEnurU3hS6pWcVuaMV`, runtime source `4a531ec`. This supersedes the earlier review candidates above. The existing GitHub integration built this protected preview; no production deployment or DNS change was made.

- Homepage presents the scanner directly; the full directory remains at `/tools`. Scanner links and canonical metadata lead to the homepage; the original scanner tool URL still works and is not duplicated in the sitemap.
- Completed audits offer nine in-place views. Captured report, evidence and capability are reused without another scan. Link checks are explicit; the colour helper uses user-entered values and does not modify findings or customer sites.
- Shared text toolbars align the select and action rectangles at the same Y coordinate and 48 px height. Input text is 16 px; mobile wraps the field above aligned actions. AiDH MCP supplied design context/craft guidance; 20 reusable rendered checks passed at four widths, including no runtime errors and no overflow. See `.aidh/checks/form-controls.json`.
- Text tools accept broad named languages and arbitrary valid BCP 47 tags, disclose actual browser segmentation/collation fallback, handle RTL input, and retain content language with text only when explicit in-memory reuse is enabled. Unsupported languages receive no unrelated readability/style judgement or silently active built-in stopword preset. The named-language list varies with the browser's ICU data; it is not a list of all human languages.
- Full suite: 272 passed, zero failed, three opt-in cases skipped. Both opt-in browser tests then passed against this hosted preview, covering both UI languages/two widths, nine audit views, one start per captured audit, explicit-only link checks, keyboard selection, global text handling, input preservation, in-memory language reuse and privacy. TypeScript and ESLint passed. The earlier Neon integration remains separately verified; persistence code did not change in this refinement.
- An actual hosted mobile homepage scan passed on the preceding `da4e9b5` candidate with the same scanner/backend code, one start, nine views and no console errors. Arabic word counting and aligned controls were independently checked in the hosted browser. The final runtime changes after that test affect text preference reuse and unsupported-preset messaging, not the scanner worker.
- `/api/interface-translation?locale=ar` explicitly returns the English source and partial coverage; POST returns 503 with translation disabled. Only Swedish and English interface translations exist. Additional translations are NOT shipped: full message integration, authorisation, attribution, caching, provider tests and published-locale routing remain. No private text/evidence is submitted and no paid translation call was made. Details: `docs/global-language-support.md`.
- All 19 Sandbox sessions inspected after the bounded live tests were stopped. Production DNS, email, billing, schedules and indexing remain unchanged/inactive as previously recorded.

The latest candidate is reviewable for the functioning scanner/free toolkit and control improvements. It must not be described as a website translated into every language. Keep production and DNS cutover awaiting the owner's existing release authorisation; the later UI/language instructions did not grant it.


## Authorised production release — 29 November 2026

The owner explicitly requested push, deployment and working traffic monitoring. Runtime commits `a743150` and `2989a7a` were pushed to `feat/toolkit-launch`; draft PR1 remains unmerged. The production database migration passed against the dedicated Neon `legibly` database. Production secrets are distinct from preview and were supplied through private files/stdin without logging values.

Bootstrap deployment `dpl_9DGd79w3ShpxU8z4RqKyR42cZfq9` was built with production credentials, verified and promoted before the website DNS cutover. The scanner-enabled release `dpl_2Hr3Bz6rxh3M5HMuYXLhQ65yHxYK`, <https://legibly-gwyk7px7z-henrikhellstromgbgs-projects.vercel.app>, then passed an actual successful scan before promotion. The gateway uses `https://legibly.eu/api/scanner/fetch` in the same application, avoiding a temporary Swedish DNS/certificate propagation dependency. This is not a separate scanner service.

Production variable names added/configured: `DATABASE_URL`, `LEGIBLY_SANDBOX_SNAPSHOT_ID`, `LEGIBLY_SANDBOX_GATEWAY_ORIGIN`, `LEGIBLY_SANDBOX_GATEWAY_SECRET`, `LEGIBLY_SANDBOX_ENABLED`, `LEGIBLY_URL_TOOLS_ENABLED`, `WORKER_SECRET`, `CRON_SECRET`, `LEGIBLY_INDEXABLE`, `LEGIBLY_PUBLIC_DOMAINS_READY`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `LEGIBLY_MONITORING_SCHEDULE_ENABLED`, `LEGIBLY_EMAIL_DELIVERY_ENABLED`, `BILLING_ENABLED`, `BILLING_LAUNCH_VERIFIED`. No secret values belong in this document. Existing unrelated settings/integrations were preserved.

The recovery/retention dispatcher is now enabled once per minute in `vercel.json`, authenticated using `CRON_SECRET`. Weekly monitoring intake, outbound delivery and billing remain explicitly disabled. This is the previously costed ~43,800 invocations/month and may keep the 0.25-CU production database awake (~$19.35 compute/month at the recorded example rate, plus storage/transfer/functions/scanner use). No plan upgrade, additional hosting subscription, purchase, live payment or advertising was activated. GA standard/Search Console/Bing setup adds no paid product subscription. Actual metered bills still need reconciliation.

Final exact website DNS changes, provider record IDs, certificates, preserved email and propagation evidence are in [dns-cutover-2026-11-29.md](dns-cutover-2026-11-29.md). All four automatic certificates have now been issued. During publication, one.com briefly served negative apex answers; Cloudflare/Google DoH and DNSSEC queries became positive before some plain/local caches. Valid direct-IP HTTPS tests distinguish working hosting/TLS from lingering recursive caches. Do not change records repeatedly to chase caches. HTTP www uses Vercel's standard two-step HTTP→HTTPSwww→HTTPSapex redirect; HTTPSwww redirects directly to its matching apex. Paths/query strings are preserved.

Scanner operational evidence is recorded in [production-scanner-check.md](production-scanner-check.md); traffic consent/provider setup in [traffic-monitoring.md](traffic-monitoring.md); verified search properties and sitemap status in [search-visibility-setup.md](search-visibility-setup.md). An early synthetic GA live probe caught an extra automatically initialised pageview retaining a synthetic test query; global sanitised defaults before Google tag initialisation passed an actual-library regression before the final analytics release. Mocked command-queue tests alone were insufficient.

Rollback: retain original production `dpl_gF8PhkpBgtyHatscyb5rRx7mKmve` (<https://legibly-nme9cktfo-henrikhellstromgbgs-projects.vercel.app>). Promote it with the authenticated existing project if a full app rollback is needed. For a narrower rollback, disable scanner intake/analytics flags and rebuild the current code. Remove the active recovery cron only if scanner intake is disabled too. Keep persistent production data and the separate preview branch. DNS rollback removes only the new website custom A/CNAME records and reactivates the prior standard A records `46.30.211.38`, preserving MX/SPF/DKIM/NS and ownership records. The former site was parking with an invalid Legibly certificate, so application rollback on Vercel is preferable to website DNS rollback after a successful cutover.


Per-client scan limiting is enabled only for the direct Vercel ingress (`LEGIBLY_TRUST_PROXY=true`). [Vercel documents](https://vercel.com/docs/headers/request-headers#x-forwarded-for) that it overwrites external X-Forwarded-For to prevent spoofing, and that x-real-ip is identical. Without this existing flag, the conservative shared fallback applies the three-scan hourly allowance across the whole deployment. The site has no external reverse proxy; leave this flag off for arbitrary self-hosting. Production usage counters were not reset. A forged-header runtime check is recorded with the final release evidence.


### Final analytics and release acceptance

Final source runtime commit `6378eaa`; deployment `dpl_Ffx5k49sGdaXLvtKnnBm9EYYALGT`, <https://legibly-7gpo48whg-henrikhellstromgbgs-projects.vercel.app>, was tested and promoted. The connected-tag initialisation issue is corrected: live tests against both public domains observed exactly one pageview plus tool-open/tool-success, all Google collector responses HTTP 204, sanitised locations without test query/hash/input, and no Google requests before consent. Host-only cookies were verified. Provider report aggregation is separate and may lag; no historical traffic baseline is claimed. See [production-traffic-verification-2026-11-29.json](production-traffic-verification-2026-11-29.json).

Final production browser matrix: homepage, privacy, contrast and guide index on both domains at 390/1280 px,16 checks, zero tested axe violations, zero horizontal overflow, correct HTML language/self-canonical and working first keyboard skip target. A real check identified and fixed missing inline-link underlines on the privacy page before this final release. Fresh suite:278 passed,3 opt-in skips; TypeScript, ESLint and hosted production build passed.

The per-client ingress check sent forged x-real-ip/X-Forwarded-For values on two bounded private-target requests. Both returned 400. Hashed budget deltas showed the same ingress-client bucket and neither forged identity nor the shared fallback. No raw IP was printed; no scan allowance or customer data was reset.

Final plainDNS read-back in [dns-latest-readback-2026-11-29.json](dns-latest-readback-2026-11-29.json) returned the exact two apex values for both domains from both authoritative nameservers, Cloudflare and Google—all eight checks passed. Normal system HTTPS on legibly.se also returned 200 with valid TLS. Earlier negative-cache observations are historical; unobserved external caches may still retain records until their TTL expires.

Google/Bing domain ownership and sitemap submissions are complete. Google Swedish sitemap reports Success / 48 pages; the English initial fetch result remains pending reprocessing despite independent 200 XML checks. Bing is processing both without listed errors. These statuses do not prove indexing or ranking. No production merge was performed; the draft PR remains available for review. Keep billing, paid monitoring intake, ads, paid translation and outbound customer email off until their separately requested release work is complete.

## Redesign preview, 30 November 2026

The new supplied design and durable private `/report/[id]` journey are prepared on the existing branch/project as a protected preview. The scanner API, production database and hosting architecture are unchanged. See [redesign/verification.md](redesign/verification.md) for preview URLs, actual hosted scan evidence, refresh/sharing/privacy checks and outstanding commercial placeholders. Production still resolves to `dpl_Ffx5k49sGdaXLvtKnnBm9EYYALGT`; no redesign promotion or DNS changes were made.


Contact update, 30 November 2026: the owner selected `info@legibly.eu` for contact, support and privacy enquiries on both language domains. Application links are updated; this change does not configure mailbox delivery or alter DNS/email records.

Email observation, 30 November 2026: a public MX query for `legibly.eu` now returns priority10 `mx01.mail.icloud.com` and `mx02.mail.icloud.com`. This supersedes the historical null-MX observation for that domain; do not restore its old null MX during a website rollback. No DNS or mailbox settings were changed for the contact/icon updates, and no message was sent. Public MX discovery does not verify the individual inbox or provide a complete zone backup.


### Component-library review preview,30 November2026

Verified protected preview:https://legibly-r7iuqyeqa-henrikhellstromgbgs-projects.vercel.app (e2f57b3, existing Legibly project/team). Both language routes and private metadata/consent boundaries pass. One actual Neon/Sandbox-backed desktop job completed with explicit partial coverage and useful evidence; details are in docs/scanner-runtime.md. No DNS, nameserver, production alias, email, plan or live-billing changes were made. Existing Vercel Pro/Neon infrastructure was reused; this verification does not estimate provider billing from request counts. No new paid service was purchased.


## Authorised UI/tool release — 30 November 2026

The owner explicitly requested commit, merge, push and production deployment. PR2 merged into the toolkit branch (`6175ccd`), then PR1 merged into main (`eeec63d`). The main merge has exactly the same Git tree as the verified source `dd35fa2910fdb69a26c2469ce40cd3d529927a47`. Existing unrelated local changes were preserved.

The existing Legibly project/team built a separate **production-environment** deployment with automatic domain promotion withheld, then passed 16 Swedish/English desktop/mobile browser checks before promotion. Published deployment: **`dpl_Hv8wy2Ae3c6wEBpY5gZSwakLQbyK`**, <https://legibly-owjtcnfap-henrikhellstromgbgs-projects.vercel.app>. Both <https://legibly.se> and <https://legibly.eu> resolve to that deployment and report Ready. Preview configuration was not promoted as production.

Post-promotion verification:

- 16 real public browser checks passed on Swedish `.se` and English `.eu` at 390/1280px: HTTP200, correct HTML language/self-canonical, indexable production metadata, no horizontal overflow or page exceptions, working before/after examples, immediate Clear/empty-result removal, no expanding information sections and no Google requests before consent.
- Scrollbar visibility changes moved the header **0px** at both widths on both public domains. The generic deployment address remained noindex during candidate checks.
- Valid HTTPS responses for apex/www; HTTP308 upgrades and www308 redirects preserve paths/query strings. No DNS, certificate configuration or email records were changed.
- One actual production desktop scan of Legibly's own demo completed: one successful page, zero failed pages, two failed rules/two affected elements and 23 scoped passed checks. A private-network input returned400. No usage counters were reset. This one request-boundary check supplements the existing isolation tests; it does not prove all network security properties by itself.
- CI succeeded on the identical source tree, including production build, unit tests, ESLint, UI boundaries, strict copy and all52Playwright scenarios. Local evidence:348unit passes/9opt-in skips;92copy states/0findings;128axe/overflow checks;56text-tool cases;4website-tab fixtures; private-report fixtures passed. One locally overloaded browser case timed out and passed its isolated rerun; CI passed the full matrix.

Machine-readable non-sensitive evidence: [verification/release-2026-11-30.json](verification/release-2026-11-30.json). No report capabilities, secret values or customer inputs are stored there.

Infrastructure, environment names and recurring cost model remain as recorded above. Existing Vercel Pro/Neon/Sandbox and recovery cron are reused. Automatic main deployment remains disabled; no plan upgrade, new subscription, live billing, monitoring intake, email campaign or advertising activation occurred. The local language catalogue adds no external runtime API service.

Rollback: promote the immediately preceding production deployment `dpl_Ffx5k49sGdaXLvtKnnBm9EYYALGT` with `vercel promote https://legibly-7gpo48whg-henrikhellstromgbgs-projects.vercel.app --scope henrikhellstromgbgs-projects --yes`. Do not roll back DNS or persistent data for this application-only release. The prior deployment retains its own environment snapshot; reverify both domains and scanner intake after any rollback.

### Lighthouse preview correction — 1 December 2026

The existing `feat/toolkit-launch` preview environment was missing `LEGIBLY_TRUST_PROXY`, so its conservative fallback grouped every visitor into one three-scans/hour allowance. Enabled this non-secret flag for that preview branch on the existing direct Vercel ingress, consistent with the production ingress configuration described above. Existing deployments need rebuilding to pick it up. No quota counters, daily cost limits, production settings, DNS, plans or subscriptions were changed. Rollback: remove only this preview branch's `LEGIBLY_TRUST_PROXY` override and rebuild its preview, restoring the conservative shared limit. Never enable it behind an ingress that fails to overwrite the client-IP header.

## Scanner Preview environment recovery — 2 December 2026

The missing environment bindings on `feat/lighthouse-scanner` are resolved without reading, exporting, replacing, or rotating saved secrets. Created Vercel custom environment `scanner-preview` (`env_LYAt47sgwfRBYaYjwysZFArTS0Bb`) on the existing Legibly project/team. Its branch matcher is exactly `feat/lighthouse-scanner`. The account API confirmed zero existing custom environments and one included slot; this uses the Pro allowance, with no plan change or purchased environment pack. Existing deployment protection and fork protection remain enabled. Normal build, Sandbox, and Neon usage remains metered.

Vercel's official OpenAPI schema supports adding `customEnvironmentIds` to a project environment variable with a metadata-only PATCH, omitting `value`. Linked all 13 existing `feat/toolkit-launch` Preview bindings: `DATABASE_URL`, `WORKER_SECRET`, `LEGIBLY_SANDBOX_GATEWAY_SECRET`, `LEGIBLY_SANDBOX_GATEWAY_ORIGIN`, `LEGIBLY_SANDBOX_SNAPSHOT_ID`, `LEGIBLY_SANDBOX_ENABLED`, `VERCEL_AUTOMATION_BYPASS_SECRET`, `LEGIBLY_TRUST_PROXY`, `LEGIBLY_URL_TOOLS_ENABLED`, `LEGIBLY_INDEXABLE`, `LEGIBLY_EMAIL_DELIVERY_ENABLED`, `BILLING_ENABLED`, and `BILLING_LAUNCH_VERIFIED`. Every original target, branch, key, and type was checked unchanged after the operation. Other environment metadata was unchanged. This reuses the established Preview database and gateway, not the Production connection. No Neon role/password/database mutation was performed. Both Preview environments share their existing test data, quotas, and credentials; this is not database isolation between feature branches.

Redeployed the existing, verified source commit `9e00205231dddbc1af49b516dab3b9b07edaac81` to `scanner-preview`:

- Tested deployment: https://legibly-1wdltcmwy-henrikhellstromgbgs-projects.vercel.app
- Stable test-environment alias: https://legibly-env-scanner-preview-henrikhellstromgbgs-projects.vercel.app
- Deployment ID: `dpl_BRMRRmjKcQxpU4stkktB3Ji7TQZD`; Vercel status READY; target environment and source branch/SHA verified.
- Authenticated homepage request: HTTP 200, `X-Robots-Tag: noindex, nofollow`, private/no-store caching.
- One bounded real mobile scan of `https://example.com/`: accepted and completed, page duration 19,479 ms, captured page inspection and axe report, zero automated rule violations in the tested scope. This is not a compliance determination.
- Lighthouse 13.6.0 completed with Accessibility 96, Best Practices 100, SEO 67. Performance score and Speed Index were null because Chrome returned `NO_SCREENSHOTS`. FCP, LCP, TBT and CLS were retained. This verifies hosted execution and useful partial results, not complete performance measurement on every run.

No production deployment, domain change, billing activation, or customer email was performed. No owner action is needed to copy environment values. Further source deployments for the exact matched branch can use this environment; manual CLI deployments should explicitly use `--target scanner-preview`.

Rollback: remove only `env_LYAt47sgwfRBYaYjwysZFArTS0Bb` from the linked variables' `customEnvironmentIds`, preserving their values, targets, original `feat/toolkit-launch` branch, and any other environment associations. Then remove the `scanner-preview` custom environment if no longer needed. Do not delete the variables or reset the Preview database. The former branch-specific Preview and Production bindings remain in place.

References: https://openapi.vercel.sh/ (PATCH `/v9/projects/{idOrName}/env/{id}`); https://vercel.com/docs/deployments/environments (custom environments, CLI targeting, Pro included allowance).

### Stable Preview alias host correction — 2 December 2026

The stable environment alias initially returned HTTP 421 (`Unrecognised host`): the first verification used the unique deployment URL, which Vercel supplies automatically, but the custom-environment alias was not in the application's exact host allowlist. Added `LEGIBLY_PREVIEW_HOSTS` containing only `legibly-env-scanner-preview-henrikhellstromgbgs-projects.vercel.app`, scoped exclusively to `scanner-preview`. No wildcard or forwarded-host trust was introduced.

Redeployed the same source to https://legibly-hezzw2d1k-henrikhellstromgbgs-projects.vercel.app (`dpl_4bWBcouVsmwkXmozWSQmkY1hFY2A`). Verified the actual stable alias: `/` and `/?lang=en` both return HTTP 200 with correct Swedish/English HTML language and titles and `noindex, nofollow`; the existing completed scan report is retrievable through the alias. Chrome also renders the scanner form and navigation successfully at this exact URL. For environment rollback, remove this custom-environment-only allowlist variable along with the environment; leave unrelated host configuration intact.

## Authorised Lighthouse/tool release — 2 December 2026

The owner explicitly requested merge, push and deploy. Pushed the Preview recovery documentation, merged PR4 into `chore/tool-ui-trim` (`86541bb`), and merged PR3 into main (`d8e555f`). The main merge has exactly the same Git tree as tested source `f47cec0`. Unrelated local changes were preserved by building from a clean detached worktree.

Published production-environment deployment **`dpl_3qhcpmCMTuLcAXRr8zCNcmNbft1r`**, https://legibly-ebvc8n5fx-henrikhellstromgbgs-projects.vercel.app, to both public domains. The production Sandbox snapshot setting was updated to the existing Lighthouse-capable snapshot already exercised in Preview. Production credentials, gateway origin, database, quotas and service flags were preserved. No Preview database or gateway credentials were promoted into Production. This uses existing Pro/Neon/Sandbox services and their existing metered usage; no subscription, plan upgrade, DNS change or live payment activation occurred.

Verification:

- Full Quality CI passed on the identical source tree: tests, lint, UI boundaries, production build, strict copy audit and browser layout tests. Run: https://github.com/henrikhellstromgbg/legibly/actions/runs/46849311719.
- Production candidate built Ready and served both languages with noindex on the unique deployment URL. Before promotion, its production-backed scan completed with two axe violations and three Lighthouse category scores; Chrome screenshot capture was unavailable for its performance score. This intermittent limitation is retained rather than converted to zero.
- After promotion, all 16 public browser checks passed on `.se`/`.eu` at 390/1280px: scanner home, contrast, locale-appropriate readability tool, and guides. Verified HTTP200, HTML language, self-canonical, indexability, no horizontal overflow, no page exceptions, and no Google Analytics requests before consent.
- Valid HTTPS observed for both apex and www hostnames. HTTP308 upgrades and www308 redirects preserve paths and query strings. The existing HTTP-www request has an HTTPS-www hop before apex; this release does not change domain routing.
- A real public mobile scan of `https://legibly.se/exempel/demosida` completed in 22,306 ms, finding two rules/two affected elements. Lighthouse returned all four categories: Performance97, Accessibility87, Best Practices100, SEO57. These are isolated lab-profile results, not field performance or legal-compliance certification.
- Public scan response retains private/no-store and noindex/nofollow headers. A loopback URL request was rejected with HTTP400. No usage budgets were reset. This supplements rather than replaces the engine/network fixtures.

Non-sensitive evidence: [verification/release-2026-12-02.json](verification/release-2026-12-02.json). Billing, recurring monitoring intake and email delivery remain disabled. The pre-existing recovery/retention cron remains configured; this release did not independently repeat its historical scheduler-health checks. Automatic main deployments remain disabled.

Rollback: `vercel promote https://legibly-owjtcnfap-henrikhellstromgbgs-projects.vercel.app --scope henrikhellstromgbgs-projects --yes`. That preceding deployment (`dpl_Hv8wy2Ae3c6wEBpY5gZSwakLQbyK`) retains its own environment snapshot. Recheck both domains and scanner intake; do not roll back DNS or delete persistent evidence. Keep the additive `include_lighthouse` database column, which defaults to0 and is compatible with older code. If rebuilding old source, restore the previous production snapshot configuration retained privately during this release, rather than assuming a rollback promotion changes project environment settings.
