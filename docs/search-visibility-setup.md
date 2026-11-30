# Search visibility setup

Updated: 2026-11-29, 18:45 UTC. Both domains are verified in both services. Sitemap submission and crawler processing are recorded separately below.

## Ownership and properties

The existing owner Google account was reused for Google Search Console and Bing Webmaster Tools. Existing unrelated properties were left unchanged. No paid tools, research schedules, advertising or IndexNow automation were enabled.

| Service | Property | Method | Status |
| --- | --- | --- | --- |
| Google Search Console | `sc-domain:legibly.se` | DNS TXT at apex, one.com | Verified (Domain name provider); property dashboard accessible |
| Google Search Console | `sc-domain:legibly.eu` | DNS TXT at apex, one.com | Verified (Domain name provider); property dashboard accessible |
| Bing Webmaster Tools | `https://legibly.se/` | Dedicated verification CNAME | Verified; site dashboard and sitemap controls accessible |
| Bing Webmaster Tools | `https://legibly.eu/` | Dedicated verification CNAME | Verified; site dashboard accessible |

These ownership values are intentionally public DNS records, not secret credentials. Retain the records after verification to preserve ownership.

| Domain | Name | Type | Value | TTL | Status |
| --- | --- | --- | --- | --- | --- |
| legibly.se | `@` | TXT | `google-site-verification=xs4_MabDs7C2xZqLKfxwyZBkSZz9l3uyV1xzUh8om9I` | 600 | Applied; observed at ns01.one.com and ns02.one.com |
| legibly.eu | `@` | TXT | `google-site-verification=D9N_wm3h6ocswcoPSUDXWDvqRwT6bTUQ9k8vflTgCRo` | 600 | Applied; Google verified |
| legibly.se | `57803758f775ab5988e2cd680e99ab1b` | CNAME | `verify.bing.com.` | 600 | Applied; Bing verified |
| legibly.eu | `e6a61b0f808025933999ea027dbc4c1f` | CNAME | `verify.bing.com.` | 600 | Applied; Bing verified |

The DNS changes are additive ownership records. Website cutover and email records are recorded separately in `docs/dns-cutover-2026-11-29.md`. Do not remove unrelated records or the existing email configuration.

## Sitemaps and reporting

Production sitemap endpoints are `https://legibly.se/sitemap.xml` and `https://legibly.eu/sitemap.xml`. After the verified production promotion, the English sitemap returned HTTP 200 without an `X-Robots-Tag` indexing restriction; XML parsing confirmed 48 URL entries, all on `legibly.eu`. The Swedish sitemap also returned HTTP 200 over valid HTTPS using explicit resolution to `216.150.1.1` while resolver caches settled; XML parsing confirmed 48 URL entries, all on `legibly.se`. This explicit-resolution check does not prove every public resolver has propagated.

| Domain | Google Search Console | Bing Webmaster Tools |
| --- | --- | --- |
| legibly.eu | Submitted successfully 2026-11-29; initial processing status “Couldn’t fetch”, 0 discovered. Live HTTP/XML check passed; crawler retrieval is not yet verified. | Submitted 2026-11-29; “Processing”, 0 discovered, no listed sitemap errors. |
| legibly.se | Submitted 2026-11-29; **Success**, 48 discovered pages, 0 videos. | Submitted 2026-11-29; “Processing”, 0 discovered, no listed sitemap errors. |

A protected preview is not a substitute for the public sitemap. Do not repeatedly resubmit while DNS/crawler caches settle. Check the provider status again after propagation; investigate a persistent fetch failure rather than treating the submission acknowledgement as crawl success.

After ownership verification, use Search Console Performance for search impressions, clicks and queries; Page indexing and Sitemaps for discovery/indexing diagnostics. The new English Bing site shows that reports may take up to 48 hours to appear. Bing provides Search Performance and an AI Performance beta in the current account. AI citation reports are distinct from attributable visits and conversions. Both new Search Console properties show “Processing data, please check again in a day or so”. No Legibly traffic baseline is claimed during setup, and unrelated account-site metrics are not Legibly results.

GA visit/event verification is tracked by the application deployment work. Search Console/Bing data can lag; an accepted sitemap or verified property does not guarantee indexing, ranking, visits or answer-engine citations.

## Follow-up and dashboard access

- [Google: Swedish property](https://search.google.com/search-console?resource_id=sc-domain%3Alegibly.se)
- [Google: English property](https://search.google.com/search-console?resource_id=sc-domain%3Alegibly.eu)
- [Bing: Swedish site](https://www.bing.com/webmasters?siteUrl=https://legibly.se/)
- [Bing: English site](https://www.bing.com/webmasters?siteUrl=https://legibly.eu/)

After DNS caches settle, recheck the English Search Console fetch status and both Bing sitemap statuses. The English Google detail currently says “Sitemap could not be read” without a more specific reason; normal and Googlebot-user-agent HTTP probes both returned valid XML with status 200, and public robots.txt permits crawling and names the correct sitemap. The cause of Google's initial failure is not proven. If it persists, inspect authoritative/public DNS, TLS, redirects and Vercel firewall/request logs before changing content or resubmitting.

Review initial Performance reports after the providers finish processing; establish a baseline only from actual Legibly data. No recurring paid research or scheduled account jobs were started.

## References and rollback

- [Google ownership verification](https://support.google.com/webmasters/answer/9008080?hl=en)
- [Bing add and verify site](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b)
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)

To undo only this setup, remove the new Legibly properties/sites from the corresponding owner account and remove only their exact ownership records after confirming no retained property depends on them. No application secrets or billing changes are needed. Never reset the DNS zone.
