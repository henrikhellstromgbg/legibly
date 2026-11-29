# Documentation helpers: method and sources

Checked2026-11-29. Tools30–32 are local helpers, not conformance evaluations or legal determinations. No pasted text, notes or organisation details are sent, automatically stored or put into a URL. The user explicitly exports text/JSON. Source pages were retrieved directly; no customer or external recipient was contacted.

## Text spacing and reflow

[W3C WCAG2.2 Understanding1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html): test adaptation to line height1.5×font size, paragraph spacing2×, letter spacing0.12× and word spacing0.16×. These are user override values, not required default design values. Preserve font size/width when applying the four-property preset; offer the320CSS-pixel reflow width separately. Applicable language/script exceptions remain noted.

[W3C Understanding1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html):320CSS pixels for vertical-scrolling content corresponds, for example, to1280CSS pixels at400% zoom. Some content requires two-dimensional layout. The helper previews plain text only; measured horizontal overflow is a contextual-review warning, not a verdict on an absent website layout. Actual width is shown and bounded by the available column.

## Self-checklist

[WAI EasyChecks](https://www.w3.org/WAI/test-evaluate/easy-checks/) informs a practical starting workflow. The tool records the user's scope, environment, actual optional test date, statuses and notes. A blank item remains untested. It does not generate a compliance score. Form submission is explicitly limited to an approved test environment. Automated checks cannot replace all keyboard/screen-reader/content judgements.

## Public-sector statement

[Digg guidance](https://www.digg.se/kunskap-och-stod/digital-tillganglighet/skapa-en-tillganglighetsredogorelse) applies to organisations covered by Sweden's DOS Act. The template separately requests organisation/service scope, actual assessment/method/date/status, review date, inaccessible content/reasons, alternatives, relevant exception assessment, accessible feedback function and the Digg complaint route. Digg explains that email/telephone alone do not provide a sufficiently accessible feedback mechanism. The tool therefore requires a feedback-function HTTP(S) URL for this template. It cannot verify that the function itself is accessible.

No status is inferred from a scan. Public-sector status requires an explicit organisation-supplied assessment and confirmation. Missing optional facts remain marked as missing, never “no issues”. Export remains labelled a draft for review, even when the organisation explicitly supplies a full-conformance assessment.

## EAA service information

[PTS service-information guidance](https://www.pts.se/digital-inkludering/lagen-om-vissa-produkters-och-tjansters-tillganglighet/information-om-tjanstens-tillganglighet/) distinguishes EAA service information from a DOS statement. The template collects service operation, applicable requirements, how requirements are addressed and actual test/quality-assurance methods. The user must arrange accessible written/oral channels and information alongside the service/in terms or an equivalent document, and maintain it while supplying the service. A text generator cannot supply those channels.

[Swedish Act2023:254](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2023254-om-vissa-produkters-och-tjansters_sfs-2023-254/) governs scope and service-provider microenterprise exemptions. Not every business website is covered; transitions and other obligations may apply. The helper does not decide applicability or claim legal sufficiency. An EU directive page was also requested but its current robot challenge prevented retrieving the text in this source pass; no unsupported AnnexV claim was substituted.

## Exports and limits

Plain-text previews use React escaping, never HTML injection. Markdown exports escape markup and HTML supplied in user fields; JSON retains the explicitly entered bounded text. Text preview cap20,000UTF-16 units; draft fields4,000 each/40,000combined; checklist notes2,000 each. Dates are user-supplied and validated as actual calendar dates; no assessment or publication date is invented by default. Tests exercise the thresholds, required fields, unsafe URLs, injection-like input and template distinctions.
