# Legibly component primitives

These sources come from the official shadcn/ui `new-york-v4` registry, retrieved 2026-11-30:
`https://ui.shadcn.com/r/styles/new-york-v4/<component>.json`.
The installed CLI's `add --help`, `add --dry-run` and `add --view` were checked first. Project configuration remains `new-york`; the current CLI resolves its Tailwind 4 registry to `new-york-v4`.

Button, Input, Textarea, Label, Card, Badge, Table, Checkbox, Select, Slider, RadioGroup and Progress are locally owned official component sources. Radix-backed primitives use `radix-ui`. Existing `lib/utils.ts` supplies `cn`, avoiding an additional duplicate utility package. Registry source imports are adapted to project aliases.

Local adaptations:
- Table accepts `container={false}` when the caller already supplies an accessible scrolling region.
- Slider accepts `thumbLabel`/`thumbValueText` and forwards Root ARIA names to the actual thumbs.
- Button uses explicit colour/shadow transitions and retains the named `dark` and full-width size aliases.
- Canonical primitives have no `unstyled` escape hatch.

Use semantic theme variables rather than page-specific colour values. Native label associations, Radix controlled-value APIs and keyboard behavior must be tested at the product boundary after migration.

- Card accepts asChild for semantic links/articles; informational cards have no shared shadow. Clickable-card elevation comes from the shared site token.
- Default Button targets are at least44px; Input keeps16px text on desktop and mobile.
- Progress preserves actual-count maxima and bounds its indicator to finite values.
- Product compositions and styles live in `components/patterns`; `components/ui` contains the canonical primitives only. `app/globals.css` owns the global reset and theme compiler entry point. Base reset/link rules stay in the base cascade layer so component utilities work.

The shared theme lives in `app/theme.css`; legacy token names alias its semantic variables. Button variants own fills, borders and link treatment; sizes own control/hero/inline/swatch dimensions. Input `scale` selects control or hero height without replacing the native `size` attribute; Textarea `size="editor"` supplies the shared editor minimum height. Only captured colour previews use data-driven colours. The four global reduced-motion `!important` declarations are an intentional accessibility exception, not component styling.

Card `layout="media"` removes outer vertical padding and inter-section gaps for edge-to-edge illustrations; the content section supplies its own padding. Default cards retain registry spacing.

Information/settings use the always-visible `ContentSection` pattern. Accordion and Collapsible sources were removed after the owner replaced expandable views with static sections; Selects and the consent dialog retain their control semantics.

Command, Popover and Dialog were retrieved from the official `new-york-v4` registry on 2026-11-30. Their `cn`/component imports use local aliases; text sizes use16px and command input/items retain usable target heights. `cmdk` is the only added runtime package. The text-language picker composes these primitives in `components/patterns/text-language-picker.tsx`; it does not add an expandable information/settings panel. See docs/language-catalog.md for the IANA CC0 data and exact filtering.
