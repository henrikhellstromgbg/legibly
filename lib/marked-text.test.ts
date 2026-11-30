import test from "node:test";
import assert from "node:assert/strict";
import { markedTextParts } from "./marked-text.ts";
import { pageCopy } from "./i18n/page-copy.ts";

test("emphasis can be placed first, last, or in the middle by a translation", () => {
  for (const value of ["[First] words", "Words [last]", "An [inner] word"]) {
    const parts = markedTextParts(value);
    assert.equal(parts.filter((part) => part.marked).length, 1);
    assert.equal(
      parts.map((part) => part.text).join(""),
      value.replace(/[\[\]]/g, ""),
    );
  }
});
test("unmarked headings and unfinished markers remain plain text", () => {
  for (const value of [
    "A heading",
    "An [unfinished marker",
    "An empty [] marker",
  ])
    assert.deepEqual(markedTextParts(value), [{ text: value, marked: false }]);
  assert.deepEqual(markedTextParts(""), []);
});
test("HTML-looking input is plain text and every current translated heading has one mark", () => {
  assert.deepEqual(markedTextParts("[<script>alert(1)</script>]"), [
    { text: "<script>alert(1)</script>", marked: true },
  ]);
  for (const locale of Object.values(pageCopy))
    for (const value of Object.values(locale))
      assert.equal(
        markedTextParts(value).filter((part) => part.marked).length,
        1,
      );
});
