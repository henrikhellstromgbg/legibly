import test from "node:test";
import assert from "node:assert/strict";
import { inspectHost, canonicalRedirect, normaliseHost } from "./hosts.ts";
test("only exact public and explicitly configured deployment hosts are accepted", () => {
  assert.equal(inspectHost("legibly.se")?.locale, "sv");
  assert.equal(inspectHost("www.legibly.eu")?.locale, "en");
  for (const host of [
    "evillegibly.eu",
    "legibly.eu.attacker.com",
    "attacker.vercel.app",
    "legibly.eu,evil.com",
    "legibly.eu@evil.com",
    "legibly.eu/path",
  ])
    assert.equal(inspectHost(host), null);
  assert.equal(
    inspectHost("specific.vercel.app", {
      previewHosts: ["specific.vercel.app"],
    })?.kind,
    "preview",
  );
  assert.equal(
    inspectHost("localhost:3002", { allowLocal: true })?.kind,
    "local",
  );
  assert.equal(inspectHost("localhost:3002"), null);
  assert.equal(normaliseHost("LEGIBLY.SE:443"), "legibly.se");
});
test("HTTP and www redirect directly to correct HTTPS apex preserving path and query", () => {
  for (const domain of ["se", "eu"]) {
    const www = inspectHost(`www.legibly.${domain}`)!;
    assert.equal(
      canonicalRedirect(www, "http:", "/tools/lix", "?example=one%20two"),
      `https://legibly.${domain}/tools/lix?example=one%20two`,
    );
    assert.equal(
      canonicalRedirect(www, "https:", "/guides", "?a=1"),
      `https://legibly.${domain}/guides?a=1`,
    );
    assert.equal(
      canonicalRedirect(inspectHost(`legibly.${domain}`)!, "https:", "/", ""),
      null,
    );
  }
});
test("public host lookalikes and authority injection stay outside the allowlist", () => {
  for (const host of [
    "legibly.se:443@evil.test",
    "legibly.eu%2fevil.test",
    "legibly.eu\\evil.test",
    "legibly.eu\n",
    "legibly.eu?host=evil.test",
    "www.legibly.eu.evil.test",
    "legibly.se, legibly.eu",
  ]) {
    assert.equal(inspectHost(host), null, host);
  }
});
