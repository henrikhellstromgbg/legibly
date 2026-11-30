# Local scanner recovery and bounded partial coverage

Verified 30 November 2026. This record does not claim new hosted Sandbox behavior has been exercised or production released.

## Observed local failure

The existing local Aftonbladet job created at13:51:45UTC completed with no successful page tests. Its stored page error was `Timed out after 8000 ms while waiting for the WS endpoint URL to appear in stdout!`, after8275ms. The target page had not opened. The local worker had been alive for about22hours and its saved reports lacked the current coverage/inspection fields.

The stale worker was stopped only after checking there were zero queued/running jobs, accounts or monitored sites. The replacement runs `node --watch --env-file-if-exists=.env.local scripts/worker.ts` against local SQLite and reloads imported backend changes. No environment values or access capabilities are recorded here. Vercel continues to use its existing Neon/Sandbox path.

Browser startup now has a separate bounded20second allowance. The page execution budget remains30seconds. A local `setContent` fixture with every outgoing request blocked started Chrome in619ms, completed axe4.11.2 checks and returned11passes with no failed rules. This established browser availability without scanning an external site.

## Resource limits and partial results

The first bounded Aftonbladet check after worker refresh created its job in163ms, opened the public page and followed its public redirect, but reached the200request budget before producing a report. This was a separate failure from browser startup.

The engine now preserves useful captured findings only when all of these conditions hold:

- Successful main-document navigation completed before resource exhaustion.
- The loaded document has a nonempty rendered body.
- No later main navigation or fatal policy failure invalidates that state.
- The original execution deadline has not expired.

At the resource limit, further outgoing requests are blocked and loading stops. Axe and inventory capture run against the already loaded state within the same deadline; existing in-progress checks are reused. The result explicitly says `coverage: partial` and records the exhausted budget, blocked/omitted content and scope of passed checks. Private-DNS redirects, denied/failed main documents, blank documents, pre-navigation exhaustion and origin restrictions remain failures with no accessibility passes.

The200request/15MiB limits and all DNS/socket, method, origin, gateway and VM protections are unchanged. The attempted-request metric includes requests rejected after the limit; it is not a count of outbound sockets. A deterministic fixture verifies at most200outbound requests despite additional attempts.

The Sandbox runner uses the same post-load/usable-DOM conditions and shared scope note, retaining its existing VM/gateway/runtime limits. Its new branch has source, syntax and integration-fixture verification; actual hosted VM execution of this change remains unverified.

## Verification

Commands:

- `node --test lib/scanner.network.test.ts lib/scanner.test.ts lib/worker.test.ts lib/sandbox-runner.test.ts lib/sandbox-gateway.test.ts`:30passed, including10actual-Chrome pinned-gateway fixtures.
- `npx eslint lib/scanner.ts lib/scanner.network.test.ts scripts/sandbox-page.mjs`: passed.
- `npx tsc --noEmit`: passed.
- `node --check scripts/sandbox-page.mjs`: passed.

The browser fixtures include a known missing label after delayed resource exhaustion, bounded outgoing traffic, explicit partial scope and inventories. Negative cases cover HTTP403, blank rendered DOM, private-DNS redirects, initial request/byte exhaustion and off-site monitoring redirects. Other read-only and gateway protections remain covered.

One coordinated Aftonbladet desktop retest after those checks completed in about8seconds, with5998ms of engine work. It returned1successful page test,2failed rules,16affected elements,2review checks,32passed checks within the captured state, and25captured headings. Coverage was explicitly partial. Transfer was5,516,856bytes;219attempts include blocked extra requests. These are one observed page state, not a website-wide or legal evaluation. No automatic external retries were added.

Temporary local evidence logs, which contain no access tokens: `/tmp/legibly-resource-partial-final.log`, `/tmp/legibly-resource-partial-lint.log`, `/tmp/legibly-resource-partial-types.log`, `/tmp/legibly-bounded-scanner-retest.log`. The watch worker remains available; test browsers were closed.
