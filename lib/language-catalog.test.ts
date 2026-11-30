import assert from "node:assert/strict";
import test from "node:test";
import {
  LANGUAGE_RECORDS,
  LANGUAGE_REGISTRY_DATE,
} from "./data/language-subtags.ts";
import {
  canonicalLanguageSelection,
  currentLanguageLabel,
  languageOptions,
  parseLanguageRegistry,
  searchLanguages,
  selectedLanguageOption,
} from "./language-catalog.ts";

const swedish = languageOptions(LANGUAGE_RECORDS, "sv");
const english = languageOptions(LANGUAGE_RECORDS, "en");

test("vendored catalogue contains named registered languages, with unique canonical choices", () => {
  assert.equal(LANGUAGE_REGISTRY_DATE, "2026-11-18");
  assert.equal(LANGUAGE_RECORDS.length, 7923);
  const officialNames = new Set(
    LANGUAGE_RECORDS.flatMap((record) => record.slice(1)),
  );
  for (const options of [swedish, english]) {
    assert.equal(
      new Set(options.map((option) => option.tag)).size,
      options.length,
    );
    assert.ok(
      options.every(
        (option) =>
          option.label &&
          (option.label !== option.tag || officialNames.has(option.label)),
      ),
    );
  }
});

test("German is searchable by localised, English and native full names", () => {
  for (const options of [swedish, english])
    for (const query of ["German", "tyska", "Deutsch"]) {
      assert.equal(searchLanguages(options, query).options[0]?.tag, "de");
    }
  assert.equal(english.find((option) => option.tag === "adi")?.label, "Adi");
  assert.equal(
    swedish.find((option) => option.tag === "de")?.label.toLowerCase(),
    "tyska",
  );
});

test("a rare registered language has a readable fallback and remains reachable beyond mounted result limits", () => {
  assert.equal(searchLanguages(english, "Ghotuo", 1).options[0]?.tag, "aaa");
  assert.equal(searchLanguages(english, "aaa", 1).options[0]?.label, "Ghotuo");
  const initial = searchLanguages(english, "", 100);
  assert.equal(initial.options.length, 100);
  assert.ok(initial.total > 7000);
});

test("canonical aliases do not create duplicate options and regional selections are preserved", () => {
  const options = languageOptions(
    [
      ["he", "Hebrew"],
      ["iw", "Old Hebrew"],
      ["de", "German"],
    ],
    "en",
  );
  assert.equal(options.filter((option) => option.tag === "he").length, 1);
  assert.equal(searchLanguages(options, "Old Hebrew").options[0]?.tag, "he");
  assert.equal(canonicalLanguageSelection("iw-IL"), "he-IL");
  const regional = selectedLanguageOption("de-CH", "en", english);
  assert.equal(regional?.tag, "de-CH");
  assert.ok(regional?.label && regional.label !== "de-CH");
  assert.equal(currentLanguageLabel("de-CH", "sv")?.includes("de-CH"), false);
  assert.equal(selectedLanguageOption("not valid!", "en", english), undefined);
  assert.equal(selectedLanguageOption("", "en", english), undefined);
});

test("IANA parser preserves aliases/folded names and excludes deprecated, special, collection and private ranges", () => {
  const source = `File-Date: 2026-11-18
%%
Type: language
Subtag: aaa
Description: Ghotuo
Description: An alternative
  full name
%%
Type: language
Subtag: zz
Description: Old name
Deprecated: 2025-01-01
Preferred-Value: aaa
%%
Type: language
Subtag: und
Description: Undetermined
Scope: special
%%
Type: language
Subtag: afa
Description: Afro-Asiatic languages
Scope: collection
%%
Type: language
Subtag: qaa..qtz
Description: Private use
%%
Type: region
Subtag: DE
Description: Germany
`;
  assert.deepEqual(parseLanguageRegistry(source), {
    fileDate: "2026-11-18",
    records: [["aaa", "Ghotuo", "An alternative full name"]],
  });
  assert.throws(() => parseLanguageRegistry("not a registry"), /file date/);
  assert.throws(
    () =>
      parseLanguageRegistry(
        "File-Date: 2026-11-18\n%%\nType: language\nSubtag: aaa\n",
      ),
    /no name/,
  );
});
