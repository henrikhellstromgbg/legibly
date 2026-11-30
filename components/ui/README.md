# Legibly component primitives

These sources come from the official shadcn/ui `new-york-v4` registry, retrieved 2026-11-30:
`https://ui.shadcn.com/r/styles/new-york-v4/<component>.json`.
The installed CLI's `add --help`, `add --dry-run` and `add --view` were checked first. Project configuration remains `new-york`; the current CLI resolves its Tailwind 4 registry to `new-york-v4`.

Button, Input, Textarea, Label, Card, Badge, Table, Checkbox, Select, NativeSelect, Accordion, Slider, RadioGroup, Toggle/ToggleGroup, Collapsible, Progress and Separator are locally owned official component sources. Radix-backed primitives use `radix-ui`. Existing `lib/utils.ts` supplies `cn`, avoiding an additional duplicate utility package. Registry source imports are adapted to project aliases.

Local adaptations:
- Table accepts `container={false}` when the caller already supplies an accessible scrolling region.
- Slider accepts `thumbLabel`/`thumbValueText` and forwards Root ARIA names to the actual thumbs.
- Button uses explicit colour/shadow transitions and retains the named `dark` and full-width size aliases.
- Canonical primitives have no `unstyled` escape hatch. The native Disclosure compatibility component was removed after its final consumer migrated to actual Accordion.

Use semantic theme variables rather than page-specific colour values. Native label associations, Radix controlled-value APIs and keyboard behavior must be tested at the product boundary after migration.

- Card accepts asChild for semantic links/articles; informational cards have no shared shadow. Clickable-card elevation comes from the shared site token.
- Default Button targets are at least44px; Input keeps16px text on desktop and mobile.
- Progress preserves actual-count maxima and bounds its indicator to finite values.
- All product layout/style sources live here; app/globals.css owns the global reset and theme compiler entry point. Base reset/link rules stay in the base cascade layer so component utilities work.
