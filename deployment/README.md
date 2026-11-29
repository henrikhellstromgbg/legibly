# Hosted dispatcher preparation

`vercel-cron.example.json` remains a reusable fragment. The authorised 29 November 2026 release enabled its one-minute recovery/retention entry in `vercel.json`, configured `CRON_SECRET` privately, and observed two actual Vercel Cron GET 200 invocations. See `docs/production-scanner-check.md`. Weekly monitoring intake, email and billing remain disabled.

The following checklist documents the activation/recovery contract for future changes. Keep weekly monitoring intake off until its independent release gates pass:

1. Configure a strong server-only `CRON_SECRET`. Vercel sends it as a Bearer token. Keep `LEGIBLY_SANDBOX_ENABLED=true` only for the tested environment.
2. Merge the reviewed cron entry into `vercel.json` during the authorised release. Start with one invocation/minute; each handles one page/viewport, including recovery of queued/retry/expired-lease work. Do not assume the first request's `after` callback drains a crawl.
3. Leave `LEGIBLY_MONITORING_SCHEDULE_ENABLED` off while testing queue recovery. Turning it on also enqueues due verified sites through server-owned entitlements and usage budgets. This can run paid scan work; do not enable without operational release verification.
4. GET prunes expired reports, jobs, shares, sessions and budgets, then processes one unit. Verify job creation deduplication, retries, final report persistence and actual retention deletion. Inspect queue delay and failed attempts; a one-unit/minute dispatcher has a theoretical ceiling of 1,440 units/day, lower when units time out. Change capacity only from measurements.
5. Record at least two observed scheduled invocations and a multi-unit job completing across invocations before advertising automatic monitoring. Preview cron does not run automatically on Vercel; invoke the authenticated endpoint explicitly during preview tests.
6. Roll back by removing the active cron and disabling new scheduled intake; retain Postgres evidence. A short-lived active VM still has its native timeout and cleanup.

Frequent polling may prevent Neon autosuspend and increase compute costs. The production scheduler decision must account for this, rather than treating a persistent queue as free execution. No external scheduler or other hosting service is currently required.

Keep `LEGIBLY_EMAIL_DELIVERY_ENABLED=false` and billing disabled until their own delivery/payment tests. This dispatcher does not send the email outbox. Prepare a separate authenticated bounded outbox task only after an owner-approved delivery test; no customer messages are sent by this configuration.
