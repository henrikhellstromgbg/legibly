import assert from "node:assert/strict";
import test from "node:test";
import {
  CONTACT_EMAIL,
  PUBLIC_HOSTS,
  SITE_ROUTES,
  siteLanguage,
  siteOrigin,
  siteRoute,
} from "./site.ts";
import { inspectHost, localeForHeaders } from "./hosts.ts";

test("public identity and translated routes share the canonical site configuration", () => {
  assert.equal(CONTACT_EMAIL, "info@legibly.eu");
  assert.deepEqual(PUBLIC_HOSTS, { sv: "legibly.se", en: "legibly.eu" });
  assert.deepEqual(SITE_ROUTES, {
    sv: { guides: "/guider", readability: "/tools/lix" },
    en: { guides: "/guides", readability: "/tools/readability" },
  });
  for (const locale of ["sv", "en"] as const) {
    const hostname = PUBLIC_HOSTS[locale];
    assert.equal(siteOrigin(locale), `https://${hostname}`);
    assert.equal(siteLanguage(hostname), locale);
    assert.equal(siteLanguage(`www.${hostname.toUpperCase()}:443`), locale);
    assert.equal(inspectHost(hostname)?.locale, locale);
    assert.equal(inspectHost(`www.${hostname}`)?.apex, hostname);
    assert.equal(siteRoute(locale, "guides"), SITE_ROUTES[locale].guides);
    assert.equal(
      siteRoute(locale, "readability"),
      SITE_ROUTES[locale].readability,
    );
  }
});

test("public host locale cannot be overridden with forwarded or preview locale headers", () => {
  assert.equal(
    localeForHeaders(
      new Headers({
        host: PUBLIC_HOSTS.sv,
        "x-forwarded-host": PUBLIC_HOSTS.en,
        "x-legibly-locale": "en",
      }),
    ),
    "sv",
  );
  assert.equal(
    localeForHeaders(
      new Headers({
        host: PUBLIC_HOSTS.en,
        "x-forwarded-host": PUBLIC_HOSTS.sv,
        "x-legibly-locale": "sv",
      }),
    ),
    "en",
  );
  assert.throws(
    () =>
      localeForHeaders(
        new Headers({
          host: "attacker.invalid",
          "x-forwarded-host": PUBLIC_HOSTS.en,
        }),
      ),
    /Unrecognised host/,
  );
});
