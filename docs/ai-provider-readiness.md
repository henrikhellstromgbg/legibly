# Optional AI detector and language-service readiness

Checked 2026-11-29 against current provider documentation. Status: prepared, disabled and excluded from the public catalogue. No subscriptions, live/sandbox detector requests, external text submissions or model downloads were made. Test responses are fixtures only. Deterministic text-quality suggestions are independent functionality and never infer authorship.

## Decision and exact activation blockers

`lib/ai-detector.ts` prepares one GPTZero adapter because its synchronous text API and three-class response are documented. This is a technical integration choice, not a finding that its commercial terms or Swedish reliability are suitable for Legibly. The endpoint cannot be enabled by an API key alone: explicit commercial-use confirmation, evaluation confirmation, model pin and approved daily quotas are required. None is claimed verified merely because a boolean exists.

Before exposing a detector, the owner must obtain the applicable API agreement/order form, permitted redistribution/end-user presentation, actual word/overage prices and data-processing/retention terms; evaluate the chosen model on current representative English human/generated/mixed/edited text; and test provider behaviour with authorised credentials. Swedish requires its own language-specific evidence. No vendor has been contacted by this implementation.

### Required server-only environment names

- `AI_DETECTOR_ENABLED=true`
- `AI_DETECTOR_TERMS_CONFIRMED=true` — set only after applicable API/resale terms have actually been approved.
- `AI_DETECTOR_EVALUATION_CONFIRMED=true` — set only after evaluation of the pinned model, not inferred from vendor marketing.
- `GPTZERO_API_KEY`
- `GPTZERO_MODEL_VERSION` — approved model version; the API request sends `modelVersion`, and a different returned `version` fails closed.
- `AI_DETECTOR_MAX_DAILY_REQUESTS` — explicit integer1–100.
- `AI_DETECTOR_MAX_DAILY_WORDS` — explicit integer5000–500000, representing an approved allowance, not a newly purchased plan.

No `NEXT_PUBLIC` key is used. The optional integration also requires the existing authenticated private backend and durable shared quota store. Vercel's isolated web deployment without the persistent backend must not substitute per-process counters or leak this key to a client.

## API contract, privacy and limits

`POST /api/ai-detection` requires a same-origin signed-in account with verified email and JSON `{text, language:'en', consent:true}`. Consent is required for each request, before any provider call. Basic local tools remain account-free. The streamed application body limit is16KiB; detector text is100–1000 segmented words and at most5000 UTF-16 code units. Empty, short, oversized, unsupported-language or non-consented requests produce no assessment.

Server request: `POST https://api.gptzero.me/v2/predict/text`, `x-api-key` header, JSON `document` and evaluated `modelVersion`. Response handling uses the documented single entry in `documents`, `predicted_class`, `class_probabilities` and top-level `version`. Legibly returns only selected class scores, model/date, usage and qualifications; it discards provider text, sentence excerpts, arbitrary messages and unknown fields. No pasted text appears in URLs, analytics, logs or stored reports in this lane. Normal HTTP infrastructure logs and the provider's own processing still need operational verification before enabling.

The12s provider deadline includes response reading; responses are capped at256KiB and redirects are rejected. Paid POSTs have **zero automatic retries**, because a timeout can occur after charging and the reviewed endpoint does not establish an idempotency guarantee.429 and transport errors remain explicit uncertainty, not a fabricated result.

Durable deployment request, deployment worst-case word and account counters are reserved before transmission. Maximum2 attempts/account/day, additionally constrained by the explicit deployment allowance. Each attempt reserves5000 words (one word per input character is a conservative bound independent of differing provider word counters); the deployment word-counter capacity is `floor(approvedDailyWords/5000)`. Actual submitted characters and local segmented words are returned as usage metadata. Failed attempts do not refund the conservative allowance. This bounds exposure without promising exact provider billing-token equivalence or storing content. Current quota backend is the shared persistent Store; no in-memory fallback exists.

## Provider comparison: facts versus unverified suitability

| Topic | GPTZero | Copyleaks |
|---|---|---|
| Documented API | Synchronous `/v2/predict/text`; server `x-api-key`; three classes, versioned response | Token login then synchronous `/v2/writer-detector/{scanId}/check`; `sandbox` mode is explicitly separate |
| Language evidence | API says non-English uses a multilingual model; limitations page emphasises longer English prose. No Swedish-specific evaluation established here | Official AI language list explicitly includes Swedish (`sv`); optional AI Logic explanations list only English, Spanish, French, Portuguese, German and Italian |
| Commercial display/resale | Developer integration is marketed, but public site terms do not establish the exact API redistribution grant for this product | White-label integration is marketed; terms condition sublicensing on explicit permission/order form |
| Retention | Current support says API text is discarded unless dashboard storage is explicitly opted into. Verify the actual API key/account setting and contract | API marketing describes no public-model training and configurable retention; do not apply `/v3/submit` plagiarism retention defaults to the synchronous detector without checking product-specific terms |
| API economics | Current public pricing presents an API pricing action; a binding machine-readable current API price/overage schedule was not verified | Public personal/pro prices are consumer plans; API access is a custom-priced enterprise offering. Those consumer prices cannot establish a resale API cost |
| Legibly readiness | Adapter and injected-transport tests only; unlisted and disabled | Research only; no second overlapping adapter or purchased plan |

Official sources checked:

- [GPTZero API reference](https://docs.gptzero.me/api-reference/) and [quickstart](https://docs.gptzero.me/quickstart/) for authentication, endpoint and response schema.
- [GPTZero limitations](https://support.gptzero.me/articles/1787085022-what-are-the-limitations-of-gptzeros-ai-classifier), [API data handling](https://support.gptzero.me/articles/8705593161-what-data-does-gptzero-collect-when-i-use-it), [pricing](https://gptzero.me/pricing), [terms](https://gptzero.me/terms-of-use.html).
- [Copyleaks detector guide](https://docs.copyleaks.com/guides/ai-detector/ai-text-detection/), [supported AI languages and explanation languages](https://docs.copyleaks.com/reference/actions/miscellaneous/ai-detection-supported-languages/), [API offering](https://copyleaks.com/api/ai-detector), [pricing](https://copyleaks.com/pricing), [terms](https://copyleaks.com/termsofuse).

These observations do not establish independent Swedish accuracy. A listed language, a vendor accuracy figure and a meaningful independently validated probability are different claims. No vendor-wide accuracy percentage is republished as Legibly's result.

## Per-scan economics: calculate from the actual quote

A truthful currency cost per scan is unknown until the applicable API quote is available. Do not borrow a consumer subscription price or third-party pricing roundup.

For a per-word quote `r` currency units per1000 words: estimated variable fee is `providerBillableWords/1000 × r`, subject to minimum rounding, platform fee, tax and overage terms. For monthly price `P` with `Q` included words, fully utilised included-word allocation is `scanWords × P/Q`; at utilisation `u`, allocation becomes `scanWords × P/(u×Q)`, excluding overages. This is allocation, not a claim that unused words are refundable.

Example sensitivity only (not a provider price): at a hypothetical0.10/1000 words,250/500/1000-word scans cost0.025/0.05/0.10 variable units. At0.50/1000 the same scans cost0.125/0.25/0.50. Add the real provider minimum, server/request cost, retries manually authorised, support, tax and margin. Do not include unlimited AI calls in199/699SEK monitoring. Separately metered credits can be considered only once pricing, resale and retention are verified.

## Interpretation and independent evidence

The API output is labelled `provider-estimate`. Class scores are provider model outputs, not a validated probability that a named person used AI and not the percentage of words written by a model. Never turn a flag into an accusation, authorship proof or sole consequential decision. Document length, genre, editing and language affect interpretation.

[Weber-Wulff et al.,2023](https://doi.org/10.1007/s40979-023-00146-z) evaluated contemporary detectors and found reliability and obfuscation problems. This is evidence for cautious evaluation methodology, not a benchmark of today's pinned2026 model. Use new test sets with human/generated/mixed/edited examples, declared language/genre and false-positive/false-negative reporting before activation. Avoid test-set leakage and avoid presenting a small sample as market-wide performance.

## Grammar and rewriting are separate

[LanguageTool's supported-language/rule table](https://dev.languagetool.org/languages) explicitly varies in language coverage and is dated/versioned. English is listed with several variants; Swedish was not present in the reviewed table, so do not advertise Swedish comprehensive grammar checking from that evidence. A local dictionary also requires a suitable commercial licence and validates spelling, not all grammar. No full grammar tool, API-backed rewriting or large local model is published by this integration. Any future rewriting must be opt-in, preserve the original and use separate budgets. Regex style suggestions must retain their narrower name.

## Crawler and AEO source notes

This lane made no robots-policy changes. [OpenAI's crawler documentation](https://developers.openai.com/api/docs/bots) makes OAI-SearchBot(search) and GPTBot(training) independent; do not broaden an existing training permission to obtain discovery. ChatGPT-User is user-triggered and is not the search inclusion control. Preserve the actual existing policy.

[Google AI guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) and [AI features documentation](https://developers.google.com/search/docs/appearance/ai-features) are primary implementation references; no ranking/citation guarantee, llms.txt requirement or automatic FAQ/HowTo tactic is added. [Bing's guideline page](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a) required JavaScript during this retrieval, so its full current body was not independently inspected here; verify through the actual UI before asserting specific new Bing requirements.

Treg discovery was limited to balance/catalogue inspection: an existing prepaid balance was present; the Serpstat keyword endpoint advertised0.0005USD per found keyword, with a minimum-credit rule. No chargeable endpoint was called and no recurring research job was created. Search volume/CPC must not be converted into publisher revenue or summed across overlapping keywords as a traffic forecast.

## Verification

Tests inject transport and quota dependencies; they exercise disabled/configuration gates, consent/language/input bounds, reservation-before-request, bounded normalised results, score/model mismatch, no secret/text echo, no automatic retries, cancellation and streamed response limits. Actual credentials, API acceptance/model pinning, provider retention, commercial permission and hosted durable quotas remain unverified. Do not publish a detector card until those operational and product checks pass.
