# Product patterns

These compositions combine the canonical shadcn primitives in `components/ui` with Legibly's product layout. Shared tool, report, catalogue and editorial styles belong here rather than in the primitive sources. Fixed interface copy comes from the locale catalogues in `lib/i18n`.

`SingleChoice` implements exclusive selection for both labelled tool settings and category filters. Both presentations share radio semantics and the same immediate arrow/Home/End selection handler. Optional `name` is forwarded to Radix; disabled choices are excluded from keyboard selection.

The UI boundary guard audits these files for raw native controls, fixed copy and unstyled adapters. Only `audit-controls.tsx`, `colour-presentation.tsx` and `text-tool-presentation.tsx` may translate captured tool data into inline CSS properties. This explicit allowlist is for data-driven previews and measurements; fixed styling still belongs in the adjacent CSS files. New patterns do not inherit that exemption.

`ContentSection` supplies always-visible headings/content. Text, colour, audit, report, account and FAQ compositions reuse it; there are no expandable information/settings controls. Programmatic section focus does not draw a container border, while actionable controls and keyboard-scroll regions retain the shared focus indicator.
