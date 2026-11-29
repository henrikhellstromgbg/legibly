# Source verification

Checked 2026-11-29 against current primary sources. Recheck legal sources before production launch and at least every six months; recheck competitor offers before using comparisons publicly. These notes are evidence, not legal advice or a compliance verdict.

## Legal copy

Canonical exact definitions: [SFS 2023:254](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2023254-om-vissa-produkters-och-tjansters_sfs-2023-254/).

- §2: microenterprise has fewer than ten employees and annual turnover OR annual balance-sheet total not exceeding €2 million. Do not use “under €2m”, “revenue only”, or “fewer than ten OR under €2m”.
- §10: services supplied by microenterprises are exempt from this Act's accessibility requirements. This is not a blanket exemption from all product or accessibility obligations.
- §4: specified consumer services, including consumer banking, e-commerce, e-books and specified electronic communications/transport services. A brochure website is not automatically covered merely because a business owns it. The §2 e-commerce definition concerns a distance electronic service at an individual consumer's request with a view to concluding a consumer contract.
- Commencement: 28 June 2025. Transition provisions permit certain existing service contracts until expiry, no later than 27 June 2030, and certain products already used in service provision until no later than 27 June 2030. Some older media/documents/unedited archive content is excluded under specified conditions. Do not imply all obligations began simultaneously for every page.

[PTS overview](https://pts.se/digital-inkludering/lagen-om-vissa-produkters-och-tjansters-tillganglighet) confirms commencement and consumer-facing scope. Its simplified financial/headcount wording (“more than ten” and financial measures above €2m) does not faithfully express the statutory boundary; use the statute for thresholds. The app links both sources and uses the statute's definition. Other laws, fundamental-alteration/disproportionate-burden provisions and individual organisational circumstances require separate assessment; a scanner does not determine applicability.

## Competitor offers (dated observations, not permanent claims)

- [Pope Tech website pricing](https://www.pope.tech/websites/pricing): free forever, 25-page sample monthly, one website, two users, one group, unlimited rescanning, scheduled scans/reports and progress tracking. Team 50-page tier starts at US$25/month billed annually or $30 month-to-month. This invalidates price/25-page monitoring as sufficient differentiation.
- [AccessibilityChecker.org pricing](https://www.accessibilitychecker.org/pricing/): Lite 25 URLs/domain, $89/domain/month month-to-month or $69/month annually; weekly multi-device scans, grouping and instructions. Seven-day trial observed. Do not reuse certification/compliance claims.
- [Silktide pricing](https://silktide.com/pricing/): sales-led, no fixed public price observed; website/PDF accessibility, task/retesting and multi-site reporting. Legibly should remain narrower.

## Current domain observation

`legibly.se` and `legibly.eu`, including www variants, resolved to 46.30.211.38. HTTP served a one.com holding page (`lang=en_us`), no observed canonical/hreflang. HTTPS failed hostname certificate validation. No DNS, certificate or hosting changes made. Code plans host-based Swedish .se and English .eu; deployment/TLS mapping remains a launch gate. Search indexing remains disabled by default until that mapping is verified.
