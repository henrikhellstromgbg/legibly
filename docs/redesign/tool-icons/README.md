# Legibly tool illustrations

Paste this into the agent together with the `legibly-tool-icons/` folder.

---

Replace the repeated placeholder visuals on the tools pages (legibly.se and legibly.eu) with one unique illustration per tool, from `legibly-tool-icons/`.

- Put the files in `public/tool-icons/` (or the project's asset folder) and keep the filenames.
- Each SVG is 240 × 100 with a transparent background. Show it centred in the existing grey preview area (`#F4F6F8`, 100 px high) with `width: 240px; max-width: 100%; height: auto`.
- They are decorative: render with `<img src="..." alt="" aria-hidden="true">` (or inline with `aria-hidden="true"`). The card title carries the meaning.
- Add the filename to each tool's data entry (for example an `icon` field) instead of hard-coding per card. English tool names on legibly.eu use the same file as the Swedish tool.
- A tool missing from the table below keeps the current visual and gets reported back to me.
- Text inside the SVGs uses Atkinson Hyperlegible, already loaded on the site.

| Tool | File |
|---|---|
| Räkna ord | `rakna-ord.svg` |
| Räkna tecken | `rakna-tecken.svg` |
| Beräkna lästid | `lastid.svg` |
| Beräkna taltid | `taltid.svg` |
| LIX-räknare | `lix.svg` |
| Engelsk läsbarhet | `engelsk-lasbarhet.svg` |
| Granska textens stil | `textens-stil.svg` |
| Ord- och frasfrekvens | `frekvens.svg` |
| Jämför texter | `jamfor-texter.svg` |
| Ändra skiftläge | `skiftlage.svg` |
| Rensa text | `rensa-text.svg` |
| Ta bort dubbla rader | `dubbla-rader.svg` |
| Kontrastkontroll | `kontrastkontroll.svg` |
| Förbättra kontrasten | `forbattra-kontrast.svg` |
| Kontrollera en palett | `kontrollera-palett.svg` |
| Bygg en användbar palett | `bygg-palett.svg` |
| Konvertera färger | `konvertera-farger.svg` |
| Simulera färgseende | `fargseende.svg` |
| Prova typografi | `typografi.svg` |
| Skanna tillgänglighet | `skanna.svg` |
| Granska rubriker | `rubriker.svg` |
| Inventera bildtexter | `bildtexter.svg` |
| Granska länktexter | `lanktexter.svg` |
| Granska formulärfält | `formularfalt.svg` |
| Kontrollera sidmetadata | `metadata.svg` |
| Läsbarhet på en sida | `lasbarhet-sida.svg` |
| Kontrollera länkmål | `lankmal.svg` |
| Prova textavstånd och omflöde | `textavstand.svg` |
| Checklista för tillgänglighet | `checklista.svg` |
| Utkast till tillgänglighetsinformation | `tillganglighetsinformation.svg` |
