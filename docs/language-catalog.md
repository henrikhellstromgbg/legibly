# Text-language catalogue

The searchable text-language control uses the official [IANA Language Subtag Registry](https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry). IANA and the IETF dedicate protocol-registry rights under [CC0 1.0](https://www.iana.org/help/licensing-terms). No SIL table is redistributed.

- Registry file date: **2026-11-18**; retrieved **2026-11-30**.
- SHA-256 of the complete source registry: `8ac4e58567593c96e9e6d66e2017dbb8d3953dbcb42fe32ecd3b3fccdfdaba7b`.
- `lib/data/language-subtags.ts` contains **7,923** active individual-language and macrolanguage records, with their official Description names and aliases.
- The parser excludes deprecated entries, language collections, special values, private-use ranges, and non-language records. It handles repeated Description fields and folded continuation lines.
- These are registered language choices, including historical, constructed and sign languages. The catalogue does not assert that every dialect or every possible regional/script combination has a separate row.

## Display, search and saved choices

`Intl.DisplayNames` supplies Swedish/English names where the browser knows them. Official IANA Description names remain the readable fallback. Both interface-language names, English registry aliases, available native names and identifiers are searchable. Identifiers are internal values/search aliases; they are not displayed instead of a known full name. Some actual language names, such as Adi, happen to resemble their identifiers.

The control canonicalises aliases with the same platform locale rules already used by Legibly's text engines. Canonical aliases share one choice and retain their original names as search keywords. Existing regional/script tags keep their canonical full value and readable regional name; opening the picker does not replace `de-CH` with `de`. A valid existing value without a known name is preserved and clearly labelled, rather than silently changed.

The data is dynamically imported when the popup is first opened, or when a saved rare value needs its name. Search checks the full catalogue. At most 100 matching items are mounted at once, with exact names/codes ranked first and a visible refinement hint if more match. This avoids thousands of interactive DOM nodes without denying a specific registered-language lookup. A failed data load is visible and can be retried.

Language choice does not mean a browser has dedicated word/sentence rules for that language. Existing segmentation/collation fallback reporting and Swedish/English readability/style limits remain the text engines' responsibility. The separate detection action estimates Swedish or English only, as its full-name label states. Other languages are chosen manually from the searchable list. This change does not add a detection engine, translation or per-language analysis claims.

## UI sources and dependency

Official shadcn `new-york-v4` registry sources, retrieved 2026-11-30:

- [Command](https://ui.shadcn.com/r/styles/new-york-v4/command.json), backed by **cmdk**.
- [Popover](https://ui.shadcn.com/r/styles/new-york-v4/popover.json), backed by the existing **radix-ui**.
- [Dialog](https://ui.shadcn.com/r/styles/new-york-v4/dialog.json), retained because the canonical Command source exports CommandDialog.

Imports use the existing `lib/utils` `cn`, component aliases, Button and lucide. All text is at least 16px; search and command rows have usable control heights. Only `cmdk` is newly installed. The picker is a Legibly composition of these official primitives; the current standalone shadcn Combobox registry uses a different Base UI dependency and is not introduced here. Information/settings sections remain static; this popup is a real selection control.

## Refresh and checks

Download the registry from the source URL, pass it to `parseLanguageRegistry` in `lib/language-catalog.ts`, and regenerate the date plus tuple rows in `lib/data/language-subtags.ts`. Record the new source date/hash/count here and update the pinned snapshot assertions. Do not fetch data during a customer interaction from IANA or SIL.

Targeted tests in `lib/language-catalog.test.ts` cover source filtering and folded names, German/tyska/Deutsch lookup, the rare registered Ghotuo language, mounted-result bounds, canonical aliases and preserved regional values. Run `node --test lib/language-catalog.test.ts`, typecheck, lint and the UI boundary guard before release. Browser keyboard/focus verification belongs to the integrated product preview.
