import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_EXAMPLES } from "./tool-examples.ts";
import {
  analyzeText,
  cleanText,
  convertCase,
  englishReadability,
  extractPlainText,
  getDefaultStopwords,
  lix,
  phraseFrequency,
  readingTime,
  removeDuplicateLines,
  sortLines,
  textQuality,
  TEXT_LIMIT,
} from "./text.ts";

test("all fourteen text tools have bounded, useful locale-aware synthetic examples", () => {
  assert.equal(Object.keys(TOOL_EXAMPLES).length, 14);
  for (const pair of Object.values(TOOL_EXAMPLES))
    for (const locale of ["sv", "en"] as const) {
      const example = pair[locale];
      assert.ok(example.initial.trim());
      assert.ok(example.initial.length < TEXT_LIMIT);
      assert.ok(analyzeText(example.initial, example.language).words > 0);
    }
  assert.equal(TOOL_EXAMPLES.lix.en.language, "sv");
  assert.equal(TOOL_EXAMPLES.lix.en.initial, TOOL_EXAMPLES.lix.sv.initial);
  assert.equal(TOOL_EXAMPLES.readability.sv.language, "en");
  assert.equal(
    TOOL_EXAMPLES.readability.sv.initial,
    TOOL_EXAMPLES.readability.en.initial,
  );
});

test("the Swedish return examples reproduce 70.5 and 38 without changing the LIX formula", () => {
  const before = lix(TOOL_EXAMPLES.compare.sv.initial);
  const after = lix(TOOL_EXAMPLES.compare.sv.compareAfter!);
  assert.deepEqual(
    {
      words: before.words,
      sentences: before.sentences,
      longWords: before.longWords,
    },
    { words: 56, sentences: 3, longWords: 29 },
  );
  assert.equal(before.score, 56 / 3 + (100 * 29) / 56);
  assert.equal(Number(before.score!.toFixed(1)), 70.5);
  assert.deepEqual(
    {
      words: after.words,
      sentences: after.sentences,
      longWords: after.longWords,
    },
    { words: 40, sentences: 5, longWords: 12 },
  );
  assert.equal(after.score, 38);
  assert.equal(TOOL_EXAMPLES.lix.sv.initial, TOOL_EXAMPLES.compare.sv.initial);
});

test("English comparison uses English formulas and shows the effect of the original revision", () => {
  const before = englishReadability(TOOL_EXAMPLES.compare.en.initial);
  const after = englishReadability(TOOL_EXAMPLES.compare.en.compareAfter!);
  assert.deepEqual(
    {
      words: before.words,
      sentences: before.sentences,
      syllables: before.syllables,
    },
    { words: 61, sentences: 2, syllables: 111 },
  );
  assert.deepEqual(
    {
      words: after.words,
      sentences: after.sentences,
      syllables: after.syllables,
    },
    { words: 47, sentences: 5, syllables: 72 },
  );
  assert.ok(after.flesch! > before.flesch!);
  assert.ok(after.grade! < before.grade!);
});

test("reading examples last over a minute and speaking examples last about a minute at existing defaults", () => {
  assert.equal(
    analyzeText(TOOL_EXAMPLES["reading-time"].sv.initial, "sv").words,
    324,
  );
  assert.equal(
    analyzeText(TOOL_EXAMPLES["reading-time"].en.initial, "en").words,
    344,
  );
  assert.equal(
    readingTime(TOOL_EXAMPLES["reading-time"].sv.initial, 200, "sv") * 60,
    97.2,
  );
  assert.equal(
    readingTime(TOOL_EXAMPLES["reading-time"].en.initial, 200, "en") * 60,
    103.2,
  );
  assert.equal(
    analyzeText(TOOL_EXAMPLES["speaking-time"].sv.initial, "sv").words,
    123,
  );
  assert.equal(
    analyzeText(TOOL_EXAMPLES["speaking-time"].en.initial, "en").words,
    130,
  );
  assert.ok(
    Math.abs(
      readingTime(TOOL_EXAMPLES["speaking-time"].sv.initial, 130, "sv") * 60 -
        56.76923076923077,
    ) < 1e-9,
  );
  assert.equal(
    readingTime(TOOL_EXAMPLES["speaking-time"].en.initial, 130, "en") * 60,
    60,
  );
});

test("style demonstrations contain real duplicate, length, spacing, passive and repeated-phrase findings", () => {
  for (const locale of ["sv", "en"] as const) {
    const findings = textQuality(
      TOOL_EXAMPLES["text-quality"][locale].initial,
      locale,
    );
    const kinds = new Set(findings.map((item) => item.kind));
    for (const kind of [
      "duplicate-word",
      "long-sentence",
      "spacing",
      "possible-passive",
      "repeated-phrase",
    ])
      assert.ok(kinds.has(kind), `${locale}: ${kind}`);
    assert.ok(
      findings.some(
        (item) =>
          item.kind === "duplicate-word" &&
          item.excerpt === (locale === "sv" ? "att att" : "to to"),
      ),
    );
    const frequency = phraseFrequency(TOOL_EXAMPLES.frequency[locale].initial, {
      locale,
      stopwords: getDefaultStopwords(locale),
    });
    assert.equal(frequency[0].phrase, locale === "sv" ? "hållbar" : "reusable");
    assert.ok(frequency[0].count >= 4);
  }
});

test("deduplication example removes three repeated lines and one empty line while preserving originals", () => {
  for (const locale of ["sv", "en"] as const) {
    const text = TOOL_EXAMPLES["duplicate-lines"][locale].initial;
    assert.equal(text.split("\n").length, 8);
    assert.equal(text.split("\n")[3], "sam@example.com ");
    assert.equal(text.split("\n").filter((line) => !line.trim()).length, 1);
    const result = removeDuplicateLines(text, {
      locale,
      caseSensitive: false,
      trim: true,
      keepEmptyLines: false,
    });
    assert.equal(
      result,
      "anna@example.com\nkim@example.com\nsam@example.com \nlo@example.com",
    );
  }
});

test("case, cleaner, sorter and inert HTML examples demonstrate their intended changes", () => {
  for (const locale of ["sv", "en"] as const) {
    const uppercase = TOOL_EXAMPLES["case-converter"][locale].uppercaseCase!;
    const converted = convertCase(uppercase, "sentence", locale, true);
    assert.notEqual(converted, uppercase);
    assert.ok(converted.includes("SMS"));
    const clean = cleanText(TOOL_EXAMPLES["text-cleaner"][locale].initial, {
      collapseSpaces: true,
      trimLineEdges: true,
      replaceNbsp: true,
      removeZeroWidth: true,
      maxBlankLines: 1,
    });
    assert.doesNotMatch(clean, / {2,}|\u00a0|\u200b|\n{3,}/u);
    const plain = extractPlainText(
      TOOL_EXAMPLES["plain-text"][locale].initial,
      "html",
    );
    assert.doesNotMatch(plain, /<script|alert\(|<strong|<div/i);
    assert.match(plain, locale === "sv" ? /Öppettider/ : /Opening hours/);
  }
  assert.equal(
    sortLines(TOOL_EXAMPLES["line-sorter"].sv.initial, {
      locale: "sv",
      empty: "remove",
      caseSensitive: false,
    }),
    "Arvika\nGöteborg\nStockholm\nUppsala\nZinkgruvan\nÅmål\nÄlmhult\nÖrebro",
  );
});

test("LIX and English readability examples share the paired comparison revisions", () => {
  for (const uiLocale of ["sv", "en"] as const) {
    assert.equal(
      TOOL_EXAMPLES.lix[uiLocale].compareAfter,
      TOOL_EXAMPLES.compare.sv.compareAfter,
    );
    assert.equal(lix(TOOL_EXAMPLES.lix[uiLocale].compareAfter!).score, 38);
    assert.equal(
      TOOL_EXAMPLES.readability[uiLocale].compareAfter,
      TOOL_EXAMPLES.compare.en.compareAfter,
    );
    const revised = englishReadability(
      TOOL_EXAMPLES.readability[uiLocale].compareAfter!,
    );
    assert.equal(Number(revised.flesch!.toFixed(1)), 67.7);
    assert.equal(Number(revised.grade!.toFixed(1)), 6.2);
  }
});
