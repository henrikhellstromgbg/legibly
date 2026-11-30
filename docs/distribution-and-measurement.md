# Distribution, sponsorship and measurement preparation

Prepared 2026-11-29. No ads, analytics collector, tracking identifiers, paid research jobs, directory submissions, prospect messages or public posts have been activated. Existing production-release restrictions still apply.

## Implemented boundaries

`components/PublicSponsorSlot.tsx` is a server-rendered, text-only optional sponsorship. It returns nothing unless complete configuration is explicitly enabled. Only article and tool footer paths are accepted by `lib/public-sponsor.ts`; private dashboards, report/share routes, APIs and input/results placements are excluded. The slot reserves a minimum height when enabled, visibly labels the commercial relationship in Swedish or English, and uses `rel="sponsored"`. It loads no scripts, images, tracking pixels or third-party assets.

Server configuration names, currently unset:

- `LEGIBLY_SPONSORSHIP_ENABLED`
- `LEGIBLY_SPONSOR_NAME`
- `LEGIBLY_SPONSOR_TEXT`
- `LEGIBLY_SPONSOR_URL`

Mount the component after the article body or after the tool's explanations, never inside an input/results panel. Pass the canonical pathname and matching `article-footer` or `tool-footer` placement. A real sponsor and explicit owner authorisation are still needed before enabling. Payment must never affect rules, findings, recommendations or editorial conclusions. Private reports and the paid dashboard remain advertising-free.

`lib/measurement.ts` prepares a strict aggregate event contract. Unknown keys are rejected, including pasted text, complete URLs, paths, accounts, screenshots, referrers and free-form errors. Tool IDs, article IDs, language, fixed error categories and plan names are bounded allowlists. An explicit adapter, enablement and consent are required. There is no default network call, browser storage, cookie, collector or automatic event subscription. These functions are preparation, not a claim that analytics is collecting data.

| Event | Meaning | Boundary |
|---|---|---|
| `tool_open` | A tool actually opened | Fixed tool ID and locale only |
| `tool_success` | A completed computation or successful scan | Trigger from verified completion, not a keystroke or queued job |
| `tool_error` | A bounded failure category | No original exception or submitted URL |
| `article_to_tool` | Reader followed a contextual tool link | Allowlisted article/tool IDs |
| `return_use` | Explicitly measured return use | No persistent identity exists yet; do not infer this event automatically |
| `monitoring_interest` | User expressed interest in a plan | Plan enum only; no email or free text |

Before wiring a collector, decide its purpose, retention, access and legal basis; publish the matching privacy notice; test refusal and withdrawal; and audit infrastructure access logs separately. Aggregated application events do not make raw hosting logs anonymous. Prefer daily aggregates and short retention. Repeat-use metrics need a separate, explicit privacy design; the current code creates no stable user identifier.

## Search Console and Bing verification

The existing root metadata accepts `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION`; no tokens have been invented or added. These verification values are public metadata, not private API keys. Use actual provider-issued values and retain them while verification depends on them.

1. In the owner's existing Google Search Console account, prepare separate Domain properties for `legibly.se` and `legibly.eu`. Obtain the exact DNS TXT challenges. Add only those records at the authoritative provider, one.com; preserve email and unrelated verification records. Alternatively, an HTTPS URL-prefix property can use the existing metadata hook once that public hostname is live. Do not substitute a protected preview property for the production domains.
2. Prepare corresponding Bing Webmaster Tools sites using the existing account. Import verified Search Console properties or obtain Bing's exact verification record/tag. Do not guess verification values. The single metadata setting supports one returned token; if the two domains require different tags, add host-scoped configuration rather than overwriting one site's token.
3. After an authorised production cutover, verify ownership, submit each domain's own `/sitemap.xml`, and inspect representative tool and article canonical URLs. Production robots/indexability gates must be enabled deliberately only for the ready public apex domains. Previews remain protected and noindex.
4. Record verification method, date, owner account, property URL and sitemap status in the infrastructure record. No private key or API token belongs in the document.

Official setup references: [Google ownership verification](https://support.google.com/webmasters/answer/9008080), [Bing Webmaster Tools](https://www.bing.com/webmasters/), [Google sitemaps guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview). Neither provider verification nor a submitted sitemap guarantees indexing.

## Measurement baseline and change ledger

There is no verified production baseline for this new catalogue. Do not retrospectively invent one. At release, record the deployment SHA/date, domain, canonical page inventory, indexability state, enabled tool set, scanner engine version and cost-control settings. Search data starts when the real properties are available.

Each substantive change to an existing page should record: date/SHA, affected URLs, hypothesis, prior comparable period, impressions/clicks/query mix, tool opens and successful use (if measurement is enabled), and the planned review date. Compare equivalent periods, account for indexing lag and low sample sizes, and avoid treating early movements as proof of cause. Preserve unresolved observations before changing the same search intent again. New useful content can proceed independently; safety and factual corrections should not wait for a measurement window.

At each release review, update the ledger below or explicitly record that no measurement was available. Monthly, inspect pending review dates. Keep Search Console impressions/clicks, answer-engine citations, attributable referral visits and conversions separate. A citation does not imply a visit, and a visit does not imply a sale.

| Change/date | Target pages | Baseline | Hypothesis | Review/status |
|---|---|---|---|---|
| Toolkit/article preview, 2026-11-29 | Canonical tool/article inventory | No public launch baseline yet | Useful tools and worked explanations can earn discovery and repeat use | Await authorised public release; no ranking conclusion |

Use first-party search/AI visibility reports only where the owner's account actually exposes them. For exploratory answer-engine checks record the exact prompt, date, engine/version when shown and observed sources. A handful of sampled answers is not a visibility score. No recurring paid research job is prepared or scheduled.

## Practical distribution checklist

Prepare assets for review before publishing or contacting anyone:

- A contrast example: `#777777` on white fails AA normal text; `#767676` on white passes. Use the article's existing exact-colour tool links, and state that usage and text size matter.
- An original Swedish before/after text example from the readability article. Show both scores from the actual engine and explain the editing choices; avoid promising that a lower score always improves meaning.
- A short description for relevant Swedish agency, accessibility and educational resource directories: free local text/colour tools plus bounded automatic website checks when hosted scanning is enabled. Record directory/editorial relevance and submission requirements; do not mass-submit.
- A small agency onboarding note linking to one useful guide, its tool and a repeatable page/viewport scope. No claims of certification, universal EAA coverage or manual review by Henrik.
- A public launch checklist: clean mobile/keyboard flow, tool success, article sources, correct languages/canonicals, domain-specific sitemap and working contact/privacy information. Operational safety gates remain; additional commercial validation is not required before a technically ready launch.

No directory submission, post, email, advertising purchase or partner contact is authorised by this preparation.

## Advertising assessment

Start with a clearly labelled direct text sponsorship on public educational pages if explicitly authorised. The current slot can display that without external ad technology or tracking. Contextual ad platforms and AdSense add vendor scripts, consent obligations, privacy disclosures, performance costs and review/approval requirements; selecting “contextual” or “non-personalised” does not itself remove cookie or personal-data obligations. No AdSense account, CMP, publisher script or vendor list has been added.

Checked against official sources on 2026-11-29: [PTS explains consent and the limited necessary-cookie exceptions](https://www.pts.se/internet-och-telefoni/kakor-cookies); ordinary statistics are not automatically necessary. [Google's publisher CMP requirement](https://support.google.com/adsense/answer/13554116?hl=en) requires a Google-certified CMP integrating the IAB TCF for personalised ads in the EEA, UK and Switzerland. Before any platform activation, recheck the exact chosen product/ad mode, EU user consent policy and local requirements, implement prior consent where required, and test refusal/withdrawal. A certified CMP is not a complete legal compliance guarantee.

Assess sponsorship fit, consent/UX cost, actual traffic and net revenue before display ads. Keep optional specialist referrals transparent and outside findings; partner agreements require separate authorisation. A one-off bounded report can be tested later without promising unlimited scans.

Sensitivity calculations only: monthly pageviews / 1,000 × assumed page RPM. At an assumed 20–100 SEK RPM, 5,000 views yields 100–500 SEK; 50,000 yields 1,000–5,000 SEK. These are arithmetic scenarios, not traffic or income forecasts. Advertising is not assumed to finance the early scanner.
