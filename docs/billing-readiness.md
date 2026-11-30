# Billing preparation, not activated billing

Updated 2026-11-29. No Stripe credentials, customer creation, Checkout, portal, webhook delivery or charges were exercised. No billing routes or payment buttons are exposed. `lib/billing.ts` is a tested adapter seam, not a completed payment integration. Do not enable billing because local monitoring tests pass.

## Proposed experiments

Monitor: 199 SEK/month excluding VAT. Agency: 699 SEK/month excluding VAT. These are hypotheses. Create explicit server-owned Stripe recurring price IDs with SEK currency and the intended VAT/tax treatment in test mode first. Do not take amounts, price IDs, customer IDs, account ownership, entitlements or return origins from browser input. The caller must reject another Checkout when an active subscription already exists; provider subscriptions must not be duplicated accidentally.

## Configuration (absent/false means unavailable)

- `BILLING_ENABLED=true` and `BILLING_LAUNCH_VERIFIED=true` are both required; leave both unset until launch gates have actually passed. Flags are operator declarations, not evidence of validation.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MONITOR_PRICE_ID`, `STRIPE_AGENCY_PRICE_ID`.
- `STRIPE_API_VERSION`: explicitly pin the version validated in Stripe test mode; do not silently inherit the account default.
- `LEGIBLY_BASE_URL`: trusted HTTPS origin; local HTTP is allowed only for loopback outside production.
- `STRIPE_PORTAL_CONFIGURATION_ID`: optional server-owned configuration. Its cancellation options must be explicitly enabled and tested.

Never commit keys. Existing environment files are not modified by this preparation.

## Required durable adapter and route work

The `BillingRepository` interface deliberately has no fake production implementation. Before connecting routes:

1. Store a unique Stripe customer mapping to the Legibly account. Customer creation uses a stable per-account idempotency key. Establish account ownership before calling Checkout/portal functions.
2. Add durable webhook receipt/lease/retry records with unique event ID and a worker. A claim returning false must mean processed or already owned by a **durable** retry queue. An in-memory map or abandoned “processing” flag is insufficient. Acknowledge only after durable acceptance. Failed reconciliation releases/retries its claim.
3. Serialize reconciliation for the same subscription/customer, including the provider fetch and local commit. The library re-fetches current Stripe state rather than trusting stale event payloads, but that alone does not prevent two concurrent fetches committing in reverse order. `applySubscription` must atomically apply the snapshot and mark the event processed; tenant/customer mapping must remain enforced in that transaction.
4. Read the unmodified raw body, verify its HMAC and timestamp before JSON handling, retain event IDs against replay, and route only verified supported events to reconciliation. Bound raw request size at the HTTP boundary too. Keep the endpoint secret separate from the API key.
5. Apply entitlements from authoritative subscription prices/status. Unknown prices do not grant access. This adapter grants only active/trialing subscriptions; `past_due`, `unpaid`, `incomplete`, `paused` and cancelled do not grant new scan capacity. Decide a documented grace/read-only policy before launch. Cancellation scheduled at period end remains active until the provider changes status; historical data retention/deletion follows the account policy separately.
6. Offer portal-based self-service cancellation. The return URL is navigation only, never proof of payment. Reconcile access through the signed-event durable path.
7. Add server-owned usage limits to monitoring. A browser’s “paid” state and a successful redirect must never mutate entitlements.

## What local tests prove

- Default-off and incomplete configuration rejection.
- Server-selected prices/customer mapping/return origin and stable idempotency headers in encoded requests.
- Portal return-origin ownership.
- Raw-body signature verification, timestamp expiry, future/replay rejection and signature rotation.
- Duplicate event suppression and retry after failed reconciliation.
- Stale events fetch current state; cancellation and failed-payment statuses are not resurrected from old snapshots.
- Unmapped customers, metadata mismatches, unknown prices and wrong subscription identities do not grant access.

These tests inject a transport/repository. They do not prove Stripe delivery, a durable database adapter, concurrent webhook serialisation, VAT handling or hosted operation.

## Paid-launch checks still open

- [ ] Hosted monitoring, isolated Chromium, scheduled jobs and cost/retention gates from launch plan pass.
- [ ] Durable customer/subscription/webhook repository and per-subscription serialisation implemented and crash-tested.
- [ ] Test-mode Checkout including payment authentication, success, cancellation and repeated checkout requests.
- [ ] Signed webhook delivery, duplicate/out-of-order events, failed payment and recovery, endpoint retry and secret rotation.
- [ ] Portal cancellation works without contacting Henrik; timing/access are verified at period end.
- [ ] Correct SEK prices, excluding-VAT presentation, invoice details and tax configuration validated.
- [ ] Real willingness to pay and pilot repeat-use criteria pass.

## Official implementation references

Checked 2026-11-29 by the research lane:

- [Create Checkout Session](https://docs.stripe.com/api/checkout/sessions/create).
- [Create billing portal session](https://docs.stripe.com/api/customer_portal/sessions/create).
- [Configure portal cancellation](https://docs.stripe.com/customer-management/configure-portal).
- [Webhook signatures, duplicates and unordered delivery](https://docs.stripe.com/webhooks).
- [Idempotent requests](https://docs.stripe.com/api/idempotent_requests).
- [Retrieve current subscription](https://docs.stripe.com/api/subscriptions/retrieve).
