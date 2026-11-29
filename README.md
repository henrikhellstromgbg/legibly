# Legibly

Self-service accessibility scanning and a local monitoring preview for small agencies. One Next.js codebase, integrated Puppeteer/axe-core scanner. No separate legibly-scanner service. No automated compliance certification, manual-review delivery gate or activated billing.

## Review the preview locally

Requires Node24.11+ and installed Chrome/Chromium. Node's SQLite API is still version-sensitive/experimental; the actual host runtime must be pinned/tested.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 3002
```

In another terminal, from the same directory/data volume:

```sh
npm run worker
```

Open http://localhost:3002 for the free page scan; http://localhost:3002/dashboard for accounts/sites. The app queues scans and the worker completes them independently. Both processes must share `LEGIBLY_DATA_DIR` (default `.data`, ignored by Git). This local mode is a development preview, not verified production network isolation.

The free scan is one page/viewport, no email gate. Evidence, inconclusive checks, passed checks, scope, engine metadata and JSON export are available immediately. Results are token-protected and expire after24h. Public budgets default to3 starts/client/hour and30 units/deployment/day. Without a trusted proxy all visitors conservatively share a client key. Repeated test scans consume this allowance.

Accounts receive a14-day bounded preview (1site/25selected pages/350execution units monthly;2extra manual runs/month). They do not create a subscription. Add a website, publish its random DNS TXT verification token, verify, discover/select pages explicitly, choose desktop/mobile and enable weekly monitoring. Domain ownership is checked again before jobs execute. A page × viewport × state is one unit; failures/retries also consume budget.

Private reports retain90days; compatible scans show new/recurring/reappeared/no-longer-detected findings and affected-count changes. Engine/configuration changes establish baselines; failed or inconclusive observations do not clear old findings. Reports can be shared with expiring7-day, revocable capability links. Anyone with that link can read that single report. Delete a site/account to delete dependent jobs/reports/shares; the worker prune enforces retention. No public-by-default saved reports.

Email delivery defaults off. With a verified sender/provider configured, users explicitly request an email verification link; only verified addresses with independent summary opt-in can receive meaningful-change messages. `npm run notifications:preview` sends nothing. `npm run notifications` starts the durable outbox sender only when configured. Actual Resend delivery/opt-out/provider idempotency remain unverified; tests use injected transports and send no email. Never put secrets in a preview's client bundle.

## Production boundary (not deployed)

Read [launch plan](docs/launch-plan.md), [execution safety](docs/execution-safety.md), [source verification](docs/source-verification.md) and [billing readiness](docs/billing-readiness.md).

`compose.yaml` prepares separate trusted web/queue workers, an untrusted remote Chromium container with no report volume or credentials, and a DNS-pinned public-only egress gateway. SQLite uses a persistent local volume on one host with WAL; independent serverless/Vercel instances are unsupported and fail closed. No external database or unrelated platform was added.

Production scans require `LEGIBLY_WORKER_ISOLATED=true`, `SCAN_EGRESS_PROXY_URL` and `BROWSER_CDP_URL`. The flags are necessary configuration, not proof of actual isolation. Host-level network tests, real Chromium launch, volume permissions/backup restore, operated schedules and reliability tests must pass before unrestricted or paid launch. Docker CLI was available here but its daemon was not running; the topology was syntax-checked, not executed.

Generate a long `WORKER_VERIFICATION_SECRET` and inspect `docker compose config` before building. Do not expose CDP, egress or internal verification endpoints. No deployment command is run automatically. Current domains were parking pages with invalidTLS; DNS/TLS mapping must be verified before enabling `LEGIBLY_INDEXABLE=true`. Host-based .se uses Swedish, .eu English, with equivalent canonicals/hreflang. Private/preview surfaces remain noindex.

Billing has tested disabled-by-default adapters, not a deployed paid product. No checkout buttons/routes or durable webhook repository are activated. Complete the atomic provider-event adapter, serialization, actual Stripe test-mode checkout/cancellation/webhook/dunning and launch gates before wiring payments. Prices199/699SEK exVAT are experiments; no unlimited scans.

## Validation

```sh
npm test
npx tsc --noEmit
npm run lint
npm run build
```

Tests use real local Chrome for rendered axe and gateway fixtures. They cover labels/alt fixes, contrast/ARIA/targetsize, mobile/hidden states, inconclusive checks, crawling loops/failures, DNS pinning/rebinding, budgets, leases, account isolation, comparison baselines/deltas, sharing/deletion, verified-email/outbox behavior and disabled billing adapters. They do not prove hosted launch readiness. Browser fixtures set controlled content and never submit arbitrary customer forms.

Initial page state is the only automated state in this preview. Approved interactive recipes, focus/keyboard/reflow/text-spacing analysis, team invitations and password recovery are follow-up work, explicitly not implied by a passing scan. No overlapping engines, generated dismissals, overlays or all-regulations platform.
