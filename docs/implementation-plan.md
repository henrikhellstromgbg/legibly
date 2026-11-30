# Legibly implementation and launch plan

Updated 29 November 2026. Working branch: `feat/toolkit-launch`. Source: the owner's complete build brief, plus bilingual editorial and hosting instructions. The current source uses one integrated scanner, one Vercel project and a separate Neon project. No manual audit is required to receive results.

## Scanner-first product flow

Owner direction, 29 November 2026: the accessibility scanner is the primary product entry point. The homepage presents its URL form immediately. The 32-tool directory remains available at `/tools` as a supporting destination.

A completed audit exposes nine in-place views: overview/findings, headings, image alternatives, link names, form labels, metadata, extracted-text readability, explicit link checks and a manual colour-pair helper. All website views reuse the same captured report and capability without navigation or new scans. Readability uses the captured text, with explicit language choice and editable input. Link destinations are fetched only after an explicit check action. Colour checking accepts user-entered values; it neither infers uncaptured colours nor changes the audited website or its findings. Rescans establish whether a developer's change is detected.

The original scanner tool URL remains usable, but canonical metadata and internal scanner links point to the homepage; the alternative route is omitted from the sitemap. The audit selector uses a labelled native radio group with arrow-key behaviour, visible focus and mobile wrapping. Existing reports remain in component memory; optional report reuse across standalone routes stays explicit.

Verification: 250 ordinary tests passed with two opt-in files skipped. The UI fixture separately checks nine views at two widths in both languages, one scan start per audit, local analysis of captured text, explicit-only link checks, keyboard selection, no overflow and axe checks. Hosted scanner-first preview evidence follows in `infrastructure-setup.md`. Production release/DNS restrictions remain in force.

## Milestones and evidence

| Milestone | Implemented result | Verification / remaining gate |
|---|---|---|
| Shared catalogue | 32 distinct tool routes; searchable categories, shared in-memory text and captured website reports; Swedish/English host routing | Registry is `lib/tool-registry.ts`; 92 localized routes tested at mobile width. Hosted website cards stay hidden until the hosted scanner is enabled and verified. |
| Text, tools 1–14 | Unicode counts, LIX, English formulas, timing, style suggestions, frequency, diff and reversible transformations | 30 engine fixtures plus browser checks of all 14 views. Private input stays local; no full grammar or authorship claim. |
| Colour, tools 15–21 | Parsing/alpha/contrast, suggestions, palettes, role comparison, local image simulation, typography | 15 engine tests and real browser flows; simulation attributed to libDaltonLens and compared with upstream C. |
| Website, tools 22–29 | Shared bounded page capture, browser accessibility names, inventories, report reuse and bounded link checks | 35 targeted fixtures and eight captured-report browser views. Local fixtures alone do not establish hosted scanner safety. Hosted proof is recorded separately below and in infrastructure notes. |
| Reflow and documents, tools 30–32 | Local spacing/reflow preview, self-checklist exports and scoped accessibility-information drafts | 11 engine fixtures and three browser flows. Public-sector, EAA and voluntary contexts remain distinct; no compliance certification. |
| Editorial | 13 topics × two languages, source citations, tested numerical examples, translations, metadata and published-only sitemap filtering | 22 content/catalogue/example tests; 26 article axe checks and 340 link/anchor checks. Source-publication status is distinct from production deployment. See `content-plan.md`. |
| Persistent hosting | Neon Postgres adapter, durable queue/checkpoints, isolated Vercel Sandbox runner and DNS preparation | Real Neon integration passed, including tenant isolation, budgets and resumable checkpoints. Sandbox Chromium/TS imports and native network rules tested; actual preview end-to-end evidence belongs in `infrastructure-setup.md`. |
| Optional services | Disabled GPTZero adapter, billing preparation, disabled sponsorship slot, allowlisted measurement interface | Injected boundary tests pass. No detector, purchase flow, advertising or analytics collector is advertised as live. Credentials/terms/provider tests block only the relevant service. |

## Delivery commits

- `a426915`: initial launch plan.
- `8b68065`: positioning and scoped reports.
- `d7a8236`: bounded crawling and network boundary.
- `a7e03d4`: private monitoring and durable local queue.
- `47758fc`: gated billing preparation.
- `a532e17`: expanded toolkit/editorial/infrastructure plan.
- `eb0e148`: patched Next and compatible dependencies.
- `61dec92`: complete bilingual toolkit and editorial source.
- `8802b6c`: Neon persistence and isolated Vercel hosting configuration.

## Production architecture

Reuse the existing Vercel Pro account and Neon Launch account. Hosted production data and jobs use a dedicated Legibly Postgres database; local SQLite remains a development adapter. Preview has its own Neon branch, database and role. Never promote an artifact built with preview credentials as the production data plane.

The scanner runs one page/viewport per short-lived Sandbox. Its native firewall permits only an exact HTTPS gateway POST, forces the gateway Host and injects preview protection credentials outside the VM. The gateway pins public DNS results to sockets, rejects private/reserved targets and state-changing URL patterns, and reserves transfer allowance before fetching. It does not send browser cookies or credentials to targets. VM cleanup runs on success and failure. Blocked/failed subresources produce partial coverage, which cannot establish that old findings were resolved.

Postgres retains job leases, retries, per-page evidence and usage budgets. An authenticated worker endpoint processes one unit per invocation. A recurring dispatcher must be enabled and tested before selling automatic monitoring; a one-time Next `after` invocation is only an initial wakeup. No active production cron is checked in. Snapshot renewal is operational maintenance: the current prepared engine snapshot expires after 30 days.

There is no demonstrated need for a separate scanner service or another hosting provider. Any additional host proposal must identify a tested limitation of the existing account first.

## Remaining operational gates

1. Finish and record actual protected-preview scanner success/failure, native egress restrictions and VM cleanup. Enable preview website tools only after that evidence.
2. Verify hosted desktop/mobile interactions and locale/indexing/cache boundaries. Keep generic deployment hosts and previews nonindexable.
3. Record exact domain records and release candidate. Obtain one production-cutover authorisation before production deployment or website DNS changes. Preserve one.com email and nameservers.
4. Activate and observe the authenticated durable dispatcher, retention pruning and scheduled scans before claiming automatic monitoring works. Keep quotas, retry limits and lease fencing enabled.
5. Before paid launch: test account recovery, sender delivery to an owner-approved address, backup/restore, retention/deletion, billing signatures/idempotency/cancellation and both domains' account flows. Live billing remains disabled.
6. Keep optional detector unlisted until credentials, current pricing/resale/retention terms and language evaluation are verified. Missing optional credentials do not block independent tools.

Commercial validation and competitor research improve the product; they are **not prerequisites for launching the functioning free tools**. Agency pilots, pricing experiments and acquisition are plans, not automatic outreach. No production promotion, nameserver migration, service purchase, subscription cancellation, live payments, ads or external test emails have been authorised.

## Validation and known limitations

Run targeted fixtures, TypeScript, ESLint, production build and hosted smoke checks after relevant changes. Current full-suite and preview results are dated in `infrastructure-setup.md`. Six high audit findings remain in Puppeteer's unused download/archive/FTP and BiDi dependency paths after compatible security patches; no critical findings remain. A Puppeteer major upgrade needs separate engine/Chromium verification.

Controlled interactive journeys remain future work; public scans test the initial state and never click arbitrary controls or submit forms. A report is bounded evidence, not legal compliance verification. Host-specific sessions do not cross between .se and .eu. Email delivery, paid checkout, automatic scheduling and production DNS/TLS must not be described as working before their actual tests pass.

Preserve unrelated starting changes in `CLAUDE.md`, `next-env.d.ts`, `docs/compliance-memory-plan.md`, `legibly-prompt.txt` and `research/`. The supplied draft was compared selectively; its whole working tree was never copied over the current project.

## Controls and global language support update

The owner's screenshot exposed a shared label/control alignment defect. Text toolbars now align the actual field and actions on the same baseline, use 48 px controls with readable 16 px input text, and place the language field above equal-width actions on narrow screens. Related tool fields and buttons use consistent sizing. AiDH was used through its MCP `get_design_context` and `get_component_guidance` tools; `.aidh/checks/form-controls.json` makes the observed geometry, overflow and runtime checks repeatable. Twenty rendered checks passed across 320, 390, 800 and 1280 px. A server/browser Intl language-catalogue mismatch found by those checks was corrected by hydrating browser-derived names after a stable initial render.

Content language is now independent of the Swedish/English interface. Text tools accept named languages plus any well-formed BCP 47 tag; Arabic, Indic, CJK, Thai, RTL, Turkish casing, locale sorting and fallback fixtures are covered. The browser's actual segmentation/collation fallback is disclosed. This is broad Unicode processing, not a claim of validated linguistic rules for every human language. LIX remains Swedish; the implemented Flesch formulas remain English; style heuristics and supplied stopwords remain Swedish/English. Unsupported text languages receive neither an invented score nor English style judgements. Extracted-text analysis inside an audit follows the same rules.

The owner also requested every language for the website interface. This is NOT completed: current published interface translations remain Swedish and English. No verified provider supports every human language. `lib/interface-translation.ts` and `/api/interface-translation` prepare a disabled, bounded provider path for fixed public message IDs only; the catalogue covers all tool names/descriptions, categories and core scanner/home/navigation copy, but not every tool sentence, report or guide. The homepage reads the local source catalogue. No private input/evidence is sent, and untranslated pages retain their actual language/canonical rather than advertising nonexistent translations. See `global-language-support.md` for the explicit remaining renderer/catalogue, credentials, attribution, budget and verification work. No provider, model download or paid translation request was activated.
