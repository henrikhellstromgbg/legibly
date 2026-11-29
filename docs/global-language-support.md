# Global language support and translation readiness

Checked 29 November 2026. No live translation requests, model downloads, credentials, purchases or production changes were made for this work.

## Three different capabilities

1. **Content language:** Unicode text processing and a valid BCP47 language tag do not imply linguistic expertise for every language. Word/sentence segmentation and collation depend on the browser's ICU/Intl data. Report requested and effective language/fallback separately. The Swedish LIX implementation and English Flesch formulas remain language-specific; unrelated languages must not receive those interpretations or English/Swedish style heuristics silently.
2. **Interface translation:** Swedish and English are the actual local source dictionaries. `localInterfaceMessages()` returns requested/effective locale, explicit original-English fallback and partial coverage. A global language picker is not evidence that a translated interface exists.
3. **Published content:** Articles require actual translated bodies, preserved claims/examples, appropriate language metadata and real equivalent URLs. A translated menu is not a translated guide. Unknown or machine-only interfaces must not manufacture translated article routes, sitemap entries or hreflang.

The owner requested broad, open-ended support rather than a small language dropdown. It would still be inaccurate to claim verified translation or readability support for every human language. Some languages lack provider support or a browser-supported segmentation model; a syntactically valid language tag proves neither.

## Fixed server-owned catalogue

`lib/interface-translation.ts` provides 100 public message IDs at this revision: all 32 registered tool titles and descriptions, four category names, and core homepage, scanner and navigation messages. Tool/category originals import the existing registry instead of maintaining competing copies. A SHA-256 catalogue version changes with these source messages.

The catalogue contains no pasted text, customer URLs, captured HTML, selectors, screenshots, form values or scan evidence. The translation function accepts **only** `targetLocale` and a unique bounded array of known `messageIds`; additional input fields and prototype/unknown message names are rejected. It cannot be used as a general-purpose text translation proxy.

**Coverage remains partial.** Much of the existing tool explanations, buttons, methodology, errors, reports and guides is not yet integrated with this message catalogue. The homepage consumes actual local source messages, while the remaining UI must be migrated deliberately. Adding credentials alone does **not** produce a fully translated website. No interface target becomes an indexed translated page merely because a provider returned messages.

Local Swedish/English originals take precedence and never require paid translation. Other languages get an explicit English-original fallback until a real translation is available. Requested and effective language are separate fields; this is not a claim of region-specific wording for a generic language dictionary.

## Prepared server adapter

No existing authorised translation integration was found in the inspected application. Existing Google PageSpeed and Resend integrations do not authorise Cloud Translation or reuse of those credentials. The prepared adapter uses [Cloud Translation Basic v2 NMT](https://cloud.google.com/translate/docs/reference/rest/v2/translate), a fixed HTTPS endpoint, `source=en`, `format=text` and `model=nmt`. It has no new SDK dependency.

The key is sent only in the server-side `X-Goog-Api-Key` header, supported by Google's [system parameters](https://cloud.google.com/apis/docs/system-parameters), rather than a URL query. The endpoint, source messages and model are server-owned. Request redirects are rejected, requests/responses use no-store, the response is size/stream bounded and the translation window is at most 12 seconds. There is no automatic retry: a timed-out request may have consumed provider allowance.

Limits at this revision:

- At most 128 unique known messages and 16,000 source Unicode code points per request.
- At most 256 KiB of response body, including streamed responses without Content-Length.
- Non-empty plain text up to 2,048 UTF-16 code units per returned message; markup/control characters and changed placeholders are rejected.
- Exact expected output count and pinned `nmt` model are required.
- Durable request and source-character allowances are reserved **before** a provider POST. Failed requests keep their conservative reservation; no unbounded retry/refund loop exists.

The configured target list must be a subset of the finite documented NMT support snapshot in the adapter. The snapshot was extracted from the [NMT table](https://cloud.google.com/translate/docs/languages#nmt), not the separate Translation LLM table. Google supports more languages than the browser API but still not every human language. Its list changes; refresh and verify it before activation. Unknown codes and unsupported exact variants are rejected rather than silently presented as supported dialects. Traditional/Simplified Chinese script aliases map explicitly to Google's documented codes.

The owning server route must bind `reserveInterfaceTranslationUsage()` to the persistent repository, apply same-origin/rate/abuse controls and cache validated messages by catalogue version and target. This library itself is neither a public endpoint nor a persistent translation cache. Public-cache eligibility applies only to fixed source UI messages, never user input or private reports.

### Environment names and activation gates

All are server-only; none belongs in `NEXT_PUBLIC` variables. Nothing below is configured or enabled by this document.

| Name | Purpose |
|---|---|
| `LEGIBLY_INTERFACE_TRANSLATION_ENABLED` | Explicit optional-service activation |
| `LEGIBLY_INTERFACE_TRANSLATION_TERMS_CONFIRMED` | Current terms/data-use/account permission reviewed |
| `LEGIBLY_INTERFACE_TRANSLATION_ATTRIBUTION_READY` | Required Google attribution/markup has actually been implemented |
| `GOOGLE_CLOUD_TRANSLATION_API_KEY` | Dedicated restricted Cloud Translation credential; never reuse a PageSpeed key implicitly |
| `LEGIBLY_INTERFACE_TRANSLATION_TARGETS` | Explicit verified supported target allowlist |
| `LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_REQUESTS` | Positive bounded durable request budget |
| `LEGIBLY_INTERFACE_TRANSLATION_MAX_DAILY_CHARACTERS` | Positive bounded durable source-character budget |

The configuration fails closed if gates, credentials, targets or valid explicit budgets are absent. The prepared maxima are 1,000 requests and 1,000,000 source characters per day; these are safety ceilings, not defaults, promised allowances or spending authorisation. Select a much smaller initial budget from an approved cost scenario before enabling service.

### Provider terms, data and attribution

Google's current [data-usage FAQ](https://cloud.google.com/translate/data-usage) states that submitted text is held briefly in memory for translation, is not used to train/improve Google Translation features, and is not claimed as Google's content. This is not a guarantee that all request metadata has zero retention. Review the actual Cloud Data Processing Addendum and service terms for the account.

The FAQ prohibits resale of the Cloud Translation API service while allowing integration into applications of independent value. Localising Legibly's fixed UI is the prepared use; do not turn this endpoint into a general translation API. Final permitted-use/account terms review remains unverified; the enabled flag alone is insufficient evidence.

The Basic endpoint is global and cannot be configured to keep processing in one region. An EU-only processing promise would need a separately verified suitable service/edition. The public-only catalogue boundary avoids sending customer evidence to that global endpoint; it does not justify sending private text later.

Google's [attribution requirements](https://cloud.google.com/translate/attribution) require clear identification of automatic Google Translate results and the prescribed powered-by attribution graphic adjacent to displayed results, plus appropriate help/application disclosure. The adapter returns links to these requirements; it does **not** implement the graphic or satisfy this obligation merely by returning a label. Keep attribution readiness disabled until the actual rendering is checked.

For unaltered machine translations made searchable, Google's [HTML markup requirements](https://cloud.google.com/translate/markup) specify machine-translation language notation such as `fr-x-mtfrom-en`, and an appropriate original-document relationship for whole-page publication. Do not apply a whole-page language claim when only a few UI messages were translated. Google [multilingual search guidance](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites) recommends distinct language URLs and real equivalents; it warns that cookie/browser-language variations may not all be discovered. No universal or fake hreflang has been added here.

### Pricing and cost measurement

[Current Basic NMT pricing](https://cloud.google.com/translate/pricing#basic) lists the first 500,000 characters/month through a shared $10 credit, then standard on-demand pricing of $20 per million source characters up to the listed tier. The credit is shared across Basic/Advanced qualifying usage and must not be assumed available to Legibly. Contract discounts and other account usage may change the invoice. No account billing access or live price acceptance was verified here.

Input characters, including whitespace, are charged per target language. The current partial English catalogue is 3,529 Unicode code points. At the listed undiscounted rate, one uncached whole-catalogue target is approximately $0.07058; 100 distinct target requests would be approximately $7.06 before credits, taxes, hosting and other usage. These are sensitivity calculations for this **partial** catalogue, not a forecast, monthly fee or full-site translation quote. Full tools, guides and updates require substantially more source content. Cache by content hash and target to avoid paying for every visitor; record charged characters, attempts, cache hits and actual provider spend. Never add recurring paid translation/research jobs automatically.

## Optional on-device translation

Chrome's [Translator API](https://developer.chrome.com/docs/ai/translator-api) is a possible separately labelled enhancement, not the global interface foundation. The current official compatibility information lists Chrome 138+ and Edge 148; Chrome's implementation is desktop-only, not mobile. Its documented list has 39 codes, including Chinese Traditional as a separate script variant; availability is still queried for each language pair. Do not generalise this to every Chromium-derived browser or every device.

A safe optional flow would feature-detect `Translator`, query `availability({sourceLanguage:'en', targetLanguage})`, then offer a deliberate user action explaining that the browser may download a pack. `create()` requires transient activation; do not trigger it on page load or through a background observer. Display download progress, allow cancellation and retain the original interface when unsupported. After download the model operates locally; the official setup documentation says translation input is not sent to Google/third parties during model use. Do not confuse that with the necessary model-pack download or broader browser telemetry.

Translate a fixed public message catalogue through React's rendering model, not arbitrary DOM nodes. A document-wide MutationObserver can accidentally include pasted text/customer evidence, fight React updates, or lose semantic attributes. Translate accessibility labels and help deliberately; preserve numbers, placeholders, code and URLs; handle RTL and mixed-language fallback explicitly. User-triggered browser translation is not server-rendered translated content and must not manufacture indexed language routes.

A safe local availability-only probe used Chrome 158 on secure localhost: `Translator` existed; English to Swedish/French/Arabic/Traditional Chinese reported downloadable, while Swahili/Icelandic/Northern Sami/Klingon reported unavailable. No `create()`, translation or model download was performed. This verifies feature/pair discovery only, not translation quality or actual model execution. No browser translation feature is activated by this adapter.

## Verification and remaining work

Twelve injected tests cover registry-backed catalogue completeness, explicit local fallback, finite exact provider coverage, disabled/credential/terms/attribution/budget gates, private-input and unknown-ID rejection, fixed public-only request bodies, reservation ordering, local-source precedence, placeholder/model/count validation, entity decoding, streamed size bounds, cancellation/timeouts, safe errors and no retries. Targeted ESLint and full TypeScript passed at implementation time.

Before activation: finish message integration across the intended UI, implement/verify required attribution, obtain authorised dedicated credentials and billing budget, refresh provider target support, add persistent validated cache, test live account authentication and cost metering in a bounded owner-approved request, evaluate important translations and RTL/mobile usability, and publish only actual complete language pages with accurate indexing metadata. Missing optional translation credentials must not block the scanner, local Unicode tools or the real Swedish/English interface.
