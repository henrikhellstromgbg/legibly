# Domain cutover — 29 November 2026

The owner authorised push and production deployment in this session. The release owner signalled READY after testing and promoting production bootstrap `dpl_9DGd79w3ShpxU8z4RqKyR42cZfq9`. The exact website changes below were applied at one.com.

## Before state

Both domains are registered with and authoritatively served by one.com (`ns01.one.com`, `ns02.one.com`). Provider-visible custom and standard records were inspected while signed in, and are recorded in `dns-provider-before-2026-11-29.json`. Public lookups from authoritative nameservers and two public resolvers are in `dns-cutover-before-2026-11-29.json`. These inventories are bounded evidence, not a complete zone backup: public queries cannot enumerate a zone, and the provider's custom/service views do not claim a complete export.

The provider shows standard parking A records for apex and www, no custom forwards, and apex null MX. No purchase, transfer, subscription, or nameserver change is needed.

## Exact planned changes

The current authenticated Vercel domain configuration recommends both rank-1 apex addresses below and the shown www target. Existing project `prj_TbRsLvng8vNXbj4DetXZtiCdh33D`, team `henrikhellstromgbgs-projects` (`team_vQjjKcBLXUG8w59wwNUe6rJt`). Both www domains are attached with permanent redirects to their matching apex.

| Domain | Name | Type | Existing | Proposed | TTL | Reason | Rollback | Status |
|---|---|---|---|---|---|---|---|---|
| legibly.se | @ | A | 46.30.211.38 | 216.150.1.1, 216.150.16.1 | 600 | Vercel rank-1 recommendation | Remove custom A; reactivate standard A | Applied; propagation verification below |
| legibly.se | www | CNAME | A 46.30.211.38 | a9db790bf7b6ce11.vercel-dns-017.com. | 600 | Vercel www hosting/redirect | Remove CNAME; reactivate standard www A | Applied; propagation verification below |
| legibly.eu | @ | A | 46.30.211.38 | 216.150.1.1, 216.150.16.1 | 600 | Vercel rank-1 recommendation | Remove custom A; reactivate standard A | Applied; propagation verification below |
| legibly.eu | www | CNAME | A 46.30.211.38 | a9db790bf7b6ce11.vercel-dns-017.com. | 600 | Vercel www hosting/redirect | Remove CNAME; reactivate standard www A | Applied; propagation verification below |

Search-engine ownership TXT records are additive and do not depend on website cutover. Their values and final status will be recorded below after application.

## Email invariants

Keep apex null MX (`0 .`) on both domains. On legibly.se keep custom records `30095139` (Resend DKIM at `resend._domainkey`), `30095714` (SPF at `send`), and `30095482` (MX at `send`). Keep provider NS service record `24` and MX service record `102`. Only standard A service records `20` (apex) and `www_36` conflict with the planned website records. Do not reset DNS.

## Verification and rollback

After changing website records, query both authoritative nameservers, Cloudflare `1.1.1.1` and Google `8.8.8.8`; distinguish authoritative completion from recursive cache propagation. Check stale AAAA, Vercel configuration, HTTPS certificates on all four hosts, HTTP→HTTPS and www→apex path/query preservation, Swedish/English content, and compare email records with the before inventory.

For rollback, delete only the newly created website custom records and reactivate the original standard apex/www A records to `46.30.211.38`. Preserve additive verification TXT and every unrelated/email record. Verify both authorities, then allow original TTLs to expire rather than making conflicting repeated changes. DNS rollback does not restore any Vercel deployment; release rollback remains the release owner's responsibility.

## Search Console verification records applied

These additive apex TXT records were created at one.com; provider-visible post-change evidence is in `dns-verification-records-2026-11-29.json`.

| Domain | Name | Type | Existing | New value | TTL | Rollback | Status |
|---|---|---|---|---|---|---|---|
| legibly.se | @ | TXT | No apex TXT | google-site-verification=xs4_MabDs7C2xZqLKfxwyZBkSZz9l3uyV1xzUh8om9I | 600 | Delete only custom record 34727721 | Applied, both authorities observed |
| legibly.eu | @ | TXT | No apex TXT | google-site-verification=D9N_wm3h6ocswcoPSUDXWDvqRwT6bTUQ9k8vflTgCRo | 600 | Delete only custom record 34727739 | Applied, initial authority response observed; verification delegated to search setup |

The existing custom email records and all four service records per domain were unchanged after these additions. Search Console verification itself is recorded in the search setup documentation.


## Authorised website cutover applied

one.com custom record IDs:

- legibly.se: apex A `34727791` / `34727795`; www CNAME `34727796`; Bing CNAME `34727790`.
- legibly.eu: apex A `34727784` / `34727788`; www CNAME `34727789`; Bing CNAME `34727779`.

Both domains' conflicting standard A records `20` and `www_36` were disabled, preserving original values for rollback. The provider-visible after-state is `dns-provider-after-2026-11-29.json`. Exact comparisons confirmed all prior custom/email records and standard MX/NS records unchanged.

Bing verification CNAMEs (TTL600) were additive: `57803758f775ab5988e2cd680e99ab1b.legibly.se` and `e6a61b0f808025933999ea027dbc4c1f.legibly.eu`, each pointing to `verify.bing.com`. Rollback, if requested, removes only those custom IDs; website rollback does not require removing verification records.

Initial verification: all four resolvers returned both EU apex A addresses and both www CNAMEs. EU HTTPS returned 200 with valid TLS; www HTTPS returned308 directly to apex and HTTP apex returned308 to HTTPS, preserving `/guides/test?x=1`. SE apex initially returned NOERROR/NODATA during provider publication despite the correct provider-visible configuration; this was reported as pending, with no conflicting repeated record writes.

SE publication detail: fresh authoritative DNSSEC (`+dnssec`, DO=1) queries returned both signed A records, while plain DO=0 queries still intermittently returned NODATA. Both Cloudflare and Google queries with DNSSEC then returned the intended addresses. Vercel's current domain API observed `configuredBy: A`, both expected `aValues`, `misconfigured: false`. This is a propagation/cache observation, not a reason to rewrite the saved records. The older CLI inspect output suggested a generic fallback IP; the current domain-specific API recommendation was retained.

Certificate status during propagation: automatic certificates existed for www.se, apex.eu and www.eu (90-day renewal). Apex.se issuance was pending. A single explicit official `vercel certs issue legibly.se` attempt returned `Response Error`; no retries or alternate DNS rewrites were performed. Google DoH still showed a cached negative response referencing earlier SOA serial `2026112903`, while Cloudflare DoH returned both final apex A addresses. Negative response TTL was600 seconds. This explains why a brief gap during standard-record replacement can remain visible after the authoritative zone is updated.

## Verified certificates and public behaviour

All four automatic certificates are now present and TLS checks pass. Apex.se certificate `cert_hAd9xMtYtzyysL8GcbLslNGA` is set to renew; all certificates show roughly90 days remaining. `domain-http-checks-2026-11-29.json` records all 8 HTTP/HTTPS apex/www cases, with SE apex deliberately resolved to its correct Vercel IP while local negative DNS caches expire. This override retains normal hostname/certificate validation.

Both apex HTTPS tool pages return200. Both HTTPSwww hosts permanently redirect308 directly to their own apex, preserving path and query. HTTPapex redirects308 to HTTPS. Vercel applies HTTPwww→HTTPSwww→HTTPSapex (two hops); this is the remaining redirect-chain limitation. No cross-domain wholesale redirect exists.

`domain-locale-checks-2026-11-29.json` confirms Swedish `lang=sv` on .se and English `lang=en` on .eu, self-canonicals, and reciprocal language alternates. All existing custom email records and MX/NS service records remain exactly equal to the authenticated before-state. No nameserver, subscription or email-provider changes were made; no new paid service was purchased. Existing Vercel Pro is reused.

Remaining observation: plain local DNS responses may retain negative caches from the brief apex replacement gap. DNSSEC queries and independent Google/Cloudflare DoH return the correct .se A records. Do not repeat writes while those caches expire.

Fresh resolver variants are recorded in `dns-se-resolver-check-2026-11-29.json`: both authorities with DNSSEC requested and Cloudflare DNS/DoH returned the final SE RRset, while Google/local plain variants still sometimes returned old negative SOA3 responses. Propagation is therefore explicitly incomplete across variants at the recorded time. All provider records are final; allow caches/provider response publication to converge rather than making further changes. Both Search Console and Bing ownership verification succeeded for both domains.


## Release owner final resolver read-back

After the publication/cache delay, [dns-latest-readback-2026-11-29.json](dns-latest-readback-2026-11-29.json) records correct plainDNS apex RRsets from ns01.one.com, ns02.one.com, 1.1.1.1 and 8.8.8.8 for both domains (all 8 checks). Normal system HTTPS legibly.se returned 200 with valid TLS. Earlier negative-cache notes above describe the cutover window, not a still-observed failure in the final read-back. No corrective DNS rewrite was needed.
