# Production scanner acceptance

Status: production acceptance passed on 29 November 2026 for deployment `dpl_2Hr3Bz6rxh3M5HMuYXLhQ65yHxYK`, following explicit readiness and promotion signals. The preparation and earlier failed candidate below are retained as history. Preview evidence in `infrastructure-setup.md` is distinct from these fresh production results.

The private operator script `/tmp/legibly-production-scanner-smoke.mjs` contains no secret values. It reads the production worker credential and dedicated production Neon connection from mode-0600 files only after execution is authorised. It must not be committed or copied into a deployment. Results are written to `/tmp/legibly-production-scanner-results.private.json` with mode 0600; public summaries exclude capabilities, credentials and customer data.

## Bounded checks

1. Submit one desktop scan of `https://example.com/` through the production public API and poll its capability-protected report. Require a completed page, retained engine/scope information and useful passed/review findings.
2. Scan one unique nonexistent example.com path. Require a failed page with no invented passed checks or accessibility findings.
3. Submit the metadata IP target. Require HTTP 400 before enqueueing.
4. Require unauthenticated worker access to return 401. Use the production worker credential for one POST with a fresh nonexistent job ID; require HTTP 200 and `worked: false`.
5. Insert two uniquely identified, owner-controlled fixtures into the separate Legibly production database: an expired report/job and an expired worker lease with an already captured successful page checkpoint. Do not alter customer records, account entitlements or usage counters. Wait for the actual scheduler to prune the expired rows and resume the checkpoint to completion. The checkpoint recovery requires no additional scan VM. Delete only the fixture jobs afterward; report/page rows cascade.
6. Independently inspect Vercel production request logs after activation and require at least two successful scheduled GET requests to `/api/internal/worker`. Keep these separate from the authenticated manual POST. Record timestamps, status and provider evidence identifying the calls as scheduled; two manual requests do not establish cron execution.
7. Read the Vercel Sandbox inventory, record relevant session status and confirm all test scan sessions stopped. Do not stop unrelated active workloads; investigate any owned test VM that failed to terminate.

Two actual public scan units are expected. Private-target and worker-auth probes do not launch browsers. The database fixtures are deleted even when polling fails. Normal production usage quotas remain charged. Polling is bounded to 150 seconds per report and four minutes for scheduled fixture processing; the database uses a single connection.

## Activation and evidence

The initial production-environment build had scanner intake disabled. Verification was executed only after the explicit candidate-readiness signal, then promotion; final production evidence follows below.

Known separation: recovery dispatch is required for abandoned public jobs. Weekly paid-monitoring intake, outbound email and live billing retain their independent activation gates. A successful automated report does not establish accessibility conformance or legal compliance.

## Production-environment candidate probe, 29 November 2026

Before promotion, the root agent authorised exactly one protected-candidate scan at `https://legibly-hfsybmmb8-henrikhellstromgbgs-projects.vercel.app`, deployment `dpl_9oibwuyQUbRnQq674H2NTrFdTo3p`. Every candidate request used the existing preview-protection bypass in a header; its value was not printed. The request was already in flight when the root agent reported that the production Swedish gateway certificate was still pending and instructed a hold.

The single job `959248d3-4cd3-4138-950e-c871e765909c` became terminal in 9,791 ms. Its report accurately contained a failed page, no passed checks or invented findings, one attempted request and zero fetched bytes. This is consistent with the unresolved production gateway TLS/DNS condition; it does **not** verify successful production scanning. No additional scan, cron fixture or database fixture was started. Wait for confirmed gateway readiness before another bounded attempt.

Sandbox inventory read-back at `2026-11-29T18:38:06.436Z`: 20 total, all 20 stopped. The newest test session, `tan-statistical-sloth-8MJD2c`, was stopped. No unrelated workload was stopped by this check.

The gateway origin was then changed to the already working `https://legibly.eu`; no extra hosting service was introduced. After a new readiness signal, one protected scan on production-environment candidate `dpl_2Hr3Bz6rxh3M5HMuYXLhQ65yHxYK`, `https://legibly-gwyk7px7z-henrikhellstromgbgs-projects.vercel.app`, succeeded before promotion. Job `1009f3eb-ba60-4fb4-b85b-30b53cfdbabf` completed in 11,090 ms with complete resource coverage, final URL `https://example.com/`, axe 4.11.2, ten passed checks, one review check and zero automatically detected failed rules. It fetched two requests/2,540 bytes. This verifies the production database/gateway/coordinator/isolated scanner path on that bounded page, not general accessibility conformance.

Its actual successful page was saved privately for the later recovery fixture. After promotion, the operator probe must use `--remaining-after-promotion` so it reuses this page rather than repeating the successful scan. Exactly one missing-path scan remains within the shared three-scan hourly allowance after the initial gateway failure and successful candidate scan. No cron fixtures have been inserted yet.

## Promoted production result

Production deployment `dpl_2Hr3Bz6rxh3M5HMuYXLhQ65yHxYK` was promoted before the remaining checks. The public acceptance origin was `https://legibly.eu`; the successful candidate scan above used the same production database, production gateway and exact deployment.

| Check | Fresh result |
| --- | --- |
| Successful production-environment scan | The candidate job above completed with useful evidence and was persisted in production. Its captured page was reused for checkpoint recovery; it was not rescanned. |
| Unavailable page through public origin | Job `ebc2bf5b-5d3e-468a-8e5c-464ad191bddf` completed with a failed page for a unique nonexistent example.com path, correct final URL, zero passed checks and zero invented findings. Elapsed 9,891 ms, two requests/2,540 bytes. |
| Private-network target | Metadata-IP submission returned HTTP 400 before enqueueing. |
| Worker authentication | Unauthenticated GET returned 401. Authenticated POST for a fresh nonexistent job returned 200 and `worked: false`. No authenticated manual GET was sent. |
| Expired-lease recovery | An owner-created job with an expired lease and one persisted successful page checkpoint was completed by the actual scheduled worker; attempts advanced from one to two. No additional scan VM was needed. |
| Retention | The scheduled GET removed the owner-created expired report and job. |
| Fixture cleanup | Final scoped database query found zero jobs, checkpoint pages or reports remaining for either fixture job ID. Fixture setup/cleanup touched no customer rows or usage counters; the public probes consumed their normal allowance. |
| Browser VM cleanup | At `2026-11-29T18:42:41.691Z`, all 22 Sandbox sessions in the inspected Legibly inventory were stopped. The three production-check VMs were stopped. |

Recovery and retention fixtures were inserted at `2026-11-29T18:41:00.227Z`; successful processing was observed at `18:41:31.386Z`. They used a completed page from the real successful production-environment scan. Cleanup was verified after removal. The total public scan allowance consumed by this verification was three units: the initial gateway-unavailable candidate, the successful replacement candidate and the missing-path check. No usage limit was reset.

Vercel provider request logs independently showed two real scheduled GET successes against the promoted deployment:

| UTC time | Request ID | Method/status | Provider client user agent |
| --- | --- | --- | --- |
| 2026-11-29 18:41:27.349 | `p9rj5-1795977687349-b2f12ad001a9` | GET 200 | `vercel-cron/1.0` |
| 2026-11-29 18:42:27.257 | `69n6p-1795977747257-3b1191cbdcaa` | GET 200 | `vercel-cron/1.0` |

Both rows identify `dpl_2Hr3Bz6rxh3M5HMuYXLhQ65yHxYK` and its immutable production deployment domain. Provider logs were read at `2026-11-29T18:42:58.395Z`. These calls are separate from the manual unauthenticated GET and authenticated POST. This verifies active recovery/retention dispatch; it does not establish weekly paid monitoring, email delivery or live billing.

Private operator evidence is retained locally in mode-0600 files: `legibly-production-scanner-results.private.json`, `legibly-production-cron-evidence.private.json` and `legibly-production-sandbox-evidence.private.json` under `/tmp`. They contain no displayed credential values and are not deployment assets. The private operator script passed `node --check`; this slice changed documentation only in the repository, and `git diff --check` passed.
