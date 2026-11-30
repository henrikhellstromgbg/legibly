# Local scanner recovery and bounded partial coverage

Verified 30 November 2026. Local recovery and the new hosted Sandbox path are verified below. No production release was performed.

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

The Sandbox runner uses the same post-load/usable-DOM conditions and shared scope note, retaining its existing VM/gateway/runtime limits. Its new branch has source, syntax and integration-fixture verification, followed by the actual protected-preview Sandbox execution recorded below.

## Verification

Commands:

- `node --test lib/scanner.network.test.ts lib/scanner.test.ts lib/worker.test.ts lib/sandbox-runner.test.ts lib/sandbox-gateway.test.ts`:30passed, including10actual-Chrome pinned-gateway fixtures.
- `npx eslint lib/scanner.ts lib/scanner.network.test.ts scripts/sandbox-page.mjs`: passed.
- `npx tsc --noEmit`: passed.
- `node --check scripts/sandbox-page.mjs`: passed.

The browser fixtures include a known missing label after delayed resource exhaustion, bounded outgoing traffic, explicit partial scope and inventories. Negative cases cover HTTP403, blank rendered DOM, private-DNS redirects, initial request/byte exhaustion and off-site monitoring redirects. Other read-only and gateway protections remain covered.

One coordinated Aftonbladet desktop retest after those checks completed in about8seconds, with5998ms of engine work. It returned1successful page test,2failed rules,16affected elements,2review checks,32passed checks within the captured state, and25captured headings. Coverage was explicitly partial. Transfer was5,516,856bytes;219attempts include blocked extra requests. These are one observed page state, not a website-wide or legal evaluation. No automatic external retries were added.

Temporary local evidence logs, which contain no access tokens: `/tmp/legibly-resource-partial-final.log`, `/tmp/legibly-resource-partial-lint.log`, `/tmp/legibly-resource-partial-types.log`, `/tmp/legibly-bounded-scanner-retest.log`. The watch worker remains available; test browsers were closed.

## Hosted verification

Implementation e2f57b3236f2d97229be71c7739f19b9a03362c6, protected Vercel preview:
https://legibly-r7iuqyeqa-henrikhellstromgbgs-projects.vercel.app

One bounded Aftonbladet desktop job returned202, then completed through the actual hosted Sandbox with1completed/0failed page tests and explicit partial coverage. It captured2failed rules,16affected elements,2review checks,32scoped passes and25headings. Engine time10,166ms;5,440,182bytes;208attempts include requests blocked after the outbound budget. Engine tags include WCAG2/2.1/2.2AA as implemented. The same-origin boundary first rejected a non-browser probe without Origin (403); the normal same-origin request was accepted. No policy was weakened for testing.

The actual private report was rendered in a browser: both findings appeared, report filter indicators were16px circles, scope/access qualifications were at the bottom, and viewing it created0new scan POSTs/0Google requests. Private consent UI and social metadata were absent. Capabilities and bypass credentials remain outside the repository. These observations verify one captured desktop state, not other pages or accessibility conformance. No further external jobs were created.

Implementation CI passed: https://github.com/henrikhellstromgbg/legibly/actions/runs/46441022862 . The local development worker and UI remain available; hosted success does not publish the preview to the production domains.
