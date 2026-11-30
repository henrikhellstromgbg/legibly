# Layout verification

30 November 2026. All images are actual browser screenshots of the built review application, with synthetic example data. Desktop is 1280×800 and mobile 390×844. The 28 Playwright tests verify aligned textarea tops/heights (±2 px), 32 px column gap, tinted readonly output, settings directly below input, one action row, 20 rem field caps, closed mobile/open desktop settings, four colour-vision rows/swatches and search/filter spacing.

Run `npm run build` then `npm run test:layout`. The runner starts its own local server and uses installed Google Chrome through Playwright. Screenshots are attached to the Playwright HTML report and saved here. Layout captures explicitly reject optional analytics so the consent panel does not cover the tool; the real unknown/reject/reopen/accept preview consent flow is checked separately and captured below. Google remains disabled in previews.

The only transformation change is sentence-case capitalization after each line break. The colour simulation matrices are unchanged. New OKLab pair warnings use our heuristic thresholds: normal distance at least 0.20 and simulated distance below 0.15, composited over white. For the default red/green pair the actual distances are 0.305890 normally, 0.124907 protan and 0.067994 deutan; the example 0.13 in the request is not the current engine’s deutan result. These are review prompts, not WCAG failures or clinical measurements.

## Svenska

| Verktyg | Dator, tomt | Dator, exempel | Mobil, tomt | Mobil, exempel |
|---|---|---|---|---|
| Ändra skiftläge | [![Ändra skiftläge, 1280, empty](screenshots/case-converter-sv-1280-empty.png)](screenshots/case-converter-sv-1280-empty.png) | [![Ändra skiftläge, 1280, example](screenshots/case-converter-sv-1280-example.png)](screenshots/case-converter-sv-1280-example.png) | [![Ändra skiftläge, 390, empty](screenshots/case-converter-sv-390-empty.png)](screenshots/case-converter-sv-390-empty.png) | [![Ändra skiftläge, 390, example](screenshots/case-converter-sv-390-example.png)](screenshots/case-converter-sv-390-example.png) |
| Rensa text | [![Rensa text, 1280, empty](screenshots/text-cleaner-sv-1280-empty.png)](screenshots/text-cleaner-sv-1280-empty.png) | [![Rensa text, 1280, example](screenshots/text-cleaner-sv-1280-example.png)](screenshots/text-cleaner-sv-1280-example.png) | [![Rensa text, 390, empty](screenshots/text-cleaner-sv-390-empty.png)](screenshots/text-cleaner-sv-390-empty.png) | [![Rensa text, 390, example](screenshots/text-cleaner-sv-390-example.png)](screenshots/text-cleaner-sv-390-example.png) |
| Ta bort dubbletter | [![Ta bort dubbletter, 1280, empty](screenshots/duplicate-lines-sv-1280-empty.png)](screenshots/duplicate-lines-sv-1280-empty.png) | [![Ta bort dubbletter, 1280, example](screenshots/duplicate-lines-sv-1280-example.png)](screenshots/duplicate-lines-sv-1280-example.png) | [![Ta bort dubbletter, 390, empty](screenshots/duplicate-lines-sv-390-empty.png)](screenshots/duplicate-lines-sv-390-empty.png) | [![Ta bort dubbletter, 390, example](screenshots/duplicate-lines-sv-390-example.png)](screenshots/duplicate-lines-sv-390-example.png) |
| Sortera rader | [![Sortera rader, 1280, empty](screenshots/line-sorter-sv-1280-empty.png)](screenshots/line-sorter-sv-1280-empty.png) | [![Sortera rader, 1280, example](screenshots/line-sorter-sv-1280-example.png)](screenshots/line-sorter-sv-1280-example.png) | [![Sortera rader, 390, empty](screenshots/line-sorter-sv-390-empty.png)](screenshots/line-sorter-sv-390-empty.png) | [![Sortera rader, 390, example](screenshots/line-sorter-sv-390-example.png)](screenshots/line-sorter-sv-390-example.png) |
| HTML till text | [![HTML till text, 1280, empty](screenshots/plain-text-sv-1280-empty.png)](screenshots/plain-text-sv-1280-empty.png) | [![HTML till text, 1280, example](screenshots/plain-text-sv-1280-example.png)](screenshots/plain-text-sv-1280-example.png) | [![HTML till text, 390, empty](screenshots/plain-text-sv-390-empty.png)](screenshots/plain-text-sv-390-empty.png) | [![HTML till text, 390, example](screenshots/plain-text-sv-390-example.png)](screenshots/plain-text-sv-390-example.png) |
| Färgblindhet | [![Färgblindhet, 1280, empty](screenshots/colour-vision-sv-1280-empty.png)](screenshots/colour-vision-sv-1280-empty.png) | [![Färgblindhet, 1280, example](screenshots/colour-vision-sv-1280-example.png)](screenshots/colour-vision-sv-1280-example.png) | [![Färgblindhet, 390, empty](screenshots/colour-vision-sv-390-empty.png)](screenshots/colour-vision-sv-390-empty.png) | [![Färgblindhet, 390, example](screenshots/colour-vision-sv-390-example.png)](screenshots/colour-vision-sv-390-example.png) |

## English

| Verktyg | Dator, tomt | Dator, exempel | Mobil, tomt | Mobil, exempel |
|---|---|---|---|---|
| Ändra skiftläge | [![Ändra skiftläge, 1280, empty](screenshots/case-converter-en-1280-empty.png)](screenshots/case-converter-en-1280-empty.png) | [![Ändra skiftläge, 1280, example](screenshots/case-converter-en-1280-example.png)](screenshots/case-converter-en-1280-example.png) | [![Ändra skiftläge, 390, empty](screenshots/case-converter-en-390-empty.png)](screenshots/case-converter-en-390-empty.png) | [![Ändra skiftläge, 390, example](screenshots/case-converter-en-390-example.png)](screenshots/case-converter-en-390-example.png) |
| Rensa text | [![Rensa text, 1280, empty](screenshots/text-cleaner-en-1280-empty.png)](screenshots/text-cleaner-en-1280-empty.png) | [![Rensa text, 1280, example](screenshots/text-cleaner-en-1280-example.png)](screenshots/text-cleaner-en-1280-example.png) | [![Rensa text, 390, empty](screenshots/text-cleaner-en-390-empty.png)](screenshots/text-cleaner-en-390-empty.png) | [![Rensa text, 390, example](screenshots/text-cleaner-en-390-example.png)](screenshots/text-cleaner-en-390-example.png) |
| Ta bort dubbletter | [![Ta bort dubbletter, 1280, empty](screenshots/duplicate-lines-en-1280-empty.png)](screenshots/duplicate-lines-en-1280-empty.png) | [![Ta bort dubbletter, 1280, example](screenshots/duplicate-lines-en-1280-example.png)](screenshots/duplicate-lines-en-1280-example.png) | [![Ta bort dubbletter, 390, empty](screenshots/duplicate-lines-en-390-empty.png)](screenshots/duplicate-lines-en-390-empty.png) | [![Ta bort dubbletter, 390, example](screenshots/duplicate-lines-en-390-example.png)](screenshots/duplicate-lines-en-390-example.png) |
| Sortera rader | [![Sortera rader, 1280, empty](screenshots/line-sorter-en-1280-empty.png)](screenshots/line-sorter-en-1280-empty.png) | [![Sortera rader, 1280, example](screenshots/line-sorter-en-1280-example.png)](screenshots/line-sorter-en-1280-example.png) | [![Sortera rader, 390, empty](screenshots/line-sorter-en-390-empty.png)](screenshots/line-sorter-en-390-empty.png) | [![Sortera rader, 390, example](screenshots/line-sorter-en-390-example.png)](screenshots/line-sorter-en-390-example.png) |
| HTML till text | [![HTML till text, 1280, empty](screenshots/plain-text-en-1280-empty.png)](screenshots/plain-text-en-1280-empty.png) | [![HTML till text, 1280, example](screenshots/plain-text-en-1280-example.png)](screenshots/plain-text-en-1280-example.png) | [![HTML till text, 390, empty](screenshots/plain-text-en-390-empty.png)](screenshots/plain-text-en-390-empty.png) | [![HTML till text, 390, example](screenshots/plain-text-en-390-example.png)](screenshots/plain-text-en-390-example.png) |
| Färgblindhet | [![Färgblindhet, 1280, empty](screenshots/colour-vision-en-1280-empty.png)](screenshots/colour-vision-en-1280-empty.png) | [![Färgblindhet, 1280, example](screenshots/colour-vision-en-1280-example.png)](screenshots/colour-vision-en-1280-example.png) | [![Färgblindhet, 390, empty](screenshots/colour-vision-en-390-empty.png)](screenshots/colour-vision-en-390-empty.png) | [![Färgblindhet, 390, example](screenshots/colour-vision-en-390-example.png)](screenshots/colour-vision-en-390-example.png) |

## Search and filters

[![Tools, sv, 1280](screenshots/directory-sv-1280.png)](screenshots/directory-sv-1280.png)

[![Tools, sv, 390](screenshots/directory-sv-390.png)](screenshots/directory-sv-390.png)

[![Tools, en, 1280](screenshots/directory-en-1280.png)](screenshots/directory-en-1280.png)

[![Tools, en, 390](screenshots/directory-en-390.png)](screenshots/directory-en-390.png)


## Consent preview

The footer disclaimer, reading-time methodology line and external-review disclaimer were removed. The preview consent interface is available on public pages. Accepting in preview does not load Google. Private reports, dashboard, demo and API routes have neither the panel nor Google.

[![Consent, sv, 1280](screenshots/cookie-sv-1280.png)](screenshots/cookie-sv-1280.png)

[![Consent, sv, 390](screenshots/cookie-sv-390.png)](screenshots/cookie-sv-390.png)

[![Consent, en, 1280](screenshots/cookie-en-1280.png)](screenshots/cookie-en-1280.png)

[![Consent, en, 390](screenshots/cookie-en-390.png)](screenshots/cookie-en-390.png)

