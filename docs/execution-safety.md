# Execution boundary and verification

No production deployment has occurred. The code fails closed for production browser scans unless a remote browser, egress gateway and explicit isolated-worker configuration are present. Configuration flags alone do not prove isolation.

## Prepared topology

`compose.yaml` keeps the trusted web app/SQLite volume and queue worker separate from the untrusted browser. Only web and worker mount reports. The browser receives no database volume, API credentials or account sessions. Its network is internal-only; the egress gateway joins that network and an external network. Only the gateway resolves/opens public target connections. The browser's CDP endpoint is not published. No scanner service/repository is revived: the worker and gateway are execution components from this same project.

The browser container intentionally uses `--no-sandbox` with dropped capabilities, non-root UID, read-only filesystem, temporary profile, memory/PID/CPU limits and network separation. This is not a reason to disable the sandbox for ordinary local Chrome. Before launch assess the target kernel/container threat model and use a stronger runtime (for example a supported sandboxed container/VM) if needed. A Chromium exploit must not gain the worker's storage or credentials.

Each job uses a fresh browser context, denies downloads and popups, bypasses service workers, blocks writes and non-web protocols and bounds requests/bytes/time. Gateway CONNECT traffic is encrypted: the gateway enforces public destinations/IP pinning, ports, bytes and lifetime; browser interception enforces GET/HEAD. Network access restrictions remain necessary even with interception. Direct public DNS is not required inside the browser/worker container: the gateway resolves targets, and a secret-protected app endpoint rechecks DNS ownership for private jobs.

Discovery is performed in the trusted web process through `safeFetch`: each hop is public-only, bounded, and pinned directly to the validated IP with original TLS identity. The same-origin crawler respects a bounded robots interpretation and selected scope. It does not automatically run browser scans on every link it finds. It deliberately rejects cross-origin monitor redirects; users must register the canonical origin (such as www/HTTPS) rather than silently expanding ownership scope. A free one-page scan may follow safe public redirects and records the final URL.

## Fresh automated evidence

Network tests exercise actual socket configuration, mixed public/private answers, private redirects, rebinding between hops, streaming oversized responses and timeouts. Browser/gateway tests exercise real remote Chrome contexts, public redirects blocked before navigation and mutation/request budgets. These tests do not establish host-level egress isolation.

`docker info` found the CLI but no running Docker daemon in this environment. Do not mark container execution or isolation verified from `docker compose config` alone. Run the following on the target host before launch:

1. Validate compose; build images and execute a public scan through the real queued worker/remote Chromium path.
2. From the browser container, prove direct internet, cloud metadata, private addresses, DNS UDP/TCP, QUIC, WebRTC and non-proxy traffic cannot escape; private redirects and rebinding must fail while a public CDN loads.
3. Confirm browser cannot read `/data`, worker secrets or app credentials; CDP and gateway ports are not internet-accessible.
4. Kill browser and worker mid-job; leases recover with bounded attempts and preserved failure scope. Verify actual CPU/memory/bytes metrics and no leaked profiles/processes.
5. Exercise domain verification loss, duplicate schedules and shared database permissions after restart/backup restore.

Public request budget:3 valid starts/client/hour and30 units/deployment/day, plus pre-DNS request limits. Without an explicitly trusted ingress, clients share a conservative key rather than trusting spoofed forwarding headers. To enable per-IP accounting set `LEGIBLY_TRUST_PROXY=true` only where ingress strips/overwrites `x-real-ip` and prevents direct app access. Global allowance still applies even when clients change IP.

Interaction states are intentionally initial-state only in this preview. No arbitrary controls or forms are clicked. Customer-approved safe recipes, focus/reflow/text spacing heuristics and deterministic keyboard journeys are future work; reports list these coverage gaps. No additional overlapping engine or generated verdict is used.

Configure access logs to redact `/share/<capability>` and query strings before launch. Public polling now carries its capability in the Authorization header rather than a URL. The scanner worker logs aggregate timing/request/byte/memory metrics without page HTML, customer URLs or report capabilities.
