import assert from "node:assert/strict";
import test from "node:test";
import {
  analyticsConfiguration,
  analyticsConsentCookie,
  analyticsEnabled,
  analyticsReferrer,
  createAnalyticsSession,
  initialiseAnalyticsTag,
  publicAnalyticsPage,
  readAnalyticsConsent,
  subscribeAnalytics,
  trackMetric,
  type AnalyticsPage,
} from "./analytics.ts";

test("only production public domains with explicit readiness can measure traffic", () => {
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "production",
    LEGIBLY_INDEXABLE: "true",
    LEGIBLY_PUBLIC_DOMAINS_READY: "se,eu",
  };
  assert.equal(analyticsEnabled("legibly.se", "G-TEST1234", env), true);
  for (const host of [
    "www.legibly.se",
    "legibly.vercel.app",
    "localhost",
    "evil.test",
  ])
    assert.equal(analyticsEnabled(host, "G-TEST1234", env), false);
  for (const override of [
    { VERCEL_ENV: "preview" },
    { LEGIBLY_INDEXABLE: "false" },
    { LEGIBLY_PUBLIC_DOMAINS_READY: "" },
  ])
    assert.equal(
      analyticsEnabled("legibly.se", "G-TEST1234", { ...env, ...override }),
      false,
    );
  assert.equal(analyticsEnabled("legibly.se", "not-an-id", env), false);
});

test("public page metadata strips user URLs, search input, fragments and dynamic titles", () => {
  const page = publicAnalyticsPage(
    "https://legibly.se/?url=https://private.test&email=owner@example.test#secret",
  )!;
  assert.equal(page.location, "https://legibly.se/");
  assert.equal(page.path, "/");
  assert.equal(page.toolId, 22);
  assert.equal(
    publicAnalyticsPage("https://legibly.se/tools/accessibility-scan")
      ?.location,
    page.location,
  );
  for (const path of [
    "/share/secret",
    "/reports/secret",
    "/dashboard",
    "/tools/unknown",
    "/guides",
    "/guider/draft",
    "/api/scan",
  ])
    assert.equal(publicAnalyticsPage(`https://legibly.se${path}`), null);
  for (const host of ["localhost", "legibly.vercel.app", "evil.test"])
    assert.equal(publicAnalyticsPage(`https://${host}/`), null);
  assert.equal(publicAnalyticsPage("http://legibly.se/"), null);
  const articles = [
    {
      path: "/guides/contrast",
      locale: "en" as const,
      title: "Contrast guide",
      id: "contrast-requirements",
    },
  ];
  assert.equal(
    publicAnalyticsPage(
      "https://legibly.eu/guides/contrast?private=1",
      articles,
    )?.title,
    "Contrast guide – Legibly",
  );
  assert.equal(
    publicAnalyticsPage("https://legibly.se/guides/contrast", articles),
    null,
  );
});

test("analytics settings use host-only cookies and disable advertising collection", () => {
  const config = analyticsConfiguration(
    publicAnalyticsPage("https://legibly.eu/")!,
    "https://www.google.com/search?q=private",
  );
  assert.equal(config.page_referrer, "https://www.google.com");
  assert.equal(config.campaign_medium, "organic");
  assert.equal(config.send_page_view, false);
  assert.equal(config.allow_google_signals, false);
  assert.equal(config.allow_ad_personalization_signals, false);
  assert.equal(config.cookie_domain, "none");
  assert.equal(config.cookie_update, false);
  assert.equal(analyticsReferrer("https://legibly.se/share/secret"), "");
  assert.equal(analyticsReferrer("https://user:secret@external.test/"), "");
  assert.equal(
    analyticsReferrer("https://external.test/path?secret=1#value"),
    "https://external.test",
  );
  assert.match(analyticsConsentCookie("denied"), /SameSite=Lax; Secure$/);
  assert.doesNotMatch(analyticsConsentCookie("granted"), /Domain=/);
  assert.equal(readAnalyticsConsent("granted"), "granted");
  assert.equal(readAnalyticsConsent("denied"), "denied");
  assert.equal(readAnalyticsConsent("malformed"), "unknown");
});

test("consent blocks all sender calls and SPA page views are deduplicated", () => {
  const calls: unknown[][] = [];
  let page: AnalyticsPage | null = publicAnalyticsPage("https://legibly.se/");
  const session = createAnalyticsSession("G-TEST1234", {
    send: (...args) => calls.push(args),
    page: () => page,
    referrer: () => "",
  });
  assert.equal(session.view(), false);
  assert.equal(
    session.record({ event: "tool_success", locale: "sv", toolId: 22 }),
    false,
  );
  assert.equal(calls.length, 0);
  session.setConsent(true);
  session.view();
  session.view();
  assert.equal(calls.filter((call) => call[1] === "page_view").length, 1);
  assert.equal(calls.filter((call) => call[1] === "tool_open").length, 1);
  page = publicAnalyticsPage("https://legibly.se/tools?secret=1");
  session.view();
  session.view();
  assert.equal(calls.filter((call) => call[1] === "page_view").length, 2);
  const count = calls.length;
  page = null;
  assert.equal(
    session.record({ event: "tool_success", locale: "sv", toolId: 22 }),
    false,
  );
  assert.equal(calls.length, count);
  page = publicAnalyticsPage("https://legibly.se/");
  session.setConsent(false);
  assert.equal(session.view(), false);
  assert.equal(calls.length, count);
});

test("tool events reject unknown fields and never queue pre-consent usage", () => {
  const calls: unknown[][] = [];
  const metric = { event: "tool_success", locale: "en", toolId: 22 };
  assert.equal(trackMetric(metric), false);
  const session = createAnalyticsSession("G-TEST1234", {
    send: (...args) => calls.push(args),
    page: () => publicAnalyticsPage("https://legibly.eu/"),
    referrer: () => "",
  });
  const unsubscribe = subscribeAnalytics(session.record);
  assert.equal(trackMetric(metric), false);
  session.setConsent(true);
  assert.equal(calls.length, 0);
  for (const key of ["text", "url", "pathname", "email", "error"])
    assert.equal(trackMetric({ ...metric, [key]: "private input" }), false);
  assert.equal(trackMetric(metric), true);
  assert.equal(calls.filter((call) => call[1] === "tool_success").length, 1);
  unsubscribe();
  assert.equal(trackMetric(metric), false);
  assert.doesNotMatch(JSON.stringify(calls), /private input/);
});

test("safe global defaults precede remote tag initialisation and explicit property config", () => {
  const calls: unknown[][] = [];
  initialiseAnalyticsTag(
    (...args) => calls.push(args),
    "G-TEST1234",
    publicAnalyticsPage("https://legibly.eu/tools/contrast?private=1")!,
    "https://external.test/private?query=1",
  );
  const jsIndex = calls.findIndex((args) => args[0] === "js");
  const globalIndex = calls.findIndex(
    (args) => args[0] === "set" && typeof args[1] === "object",
  );
  assert.ok(globalIndex < jsIndex);
  const global = calls[globalIndex][1] as Record<string, unknown>;
  assert.equal(global.send_page_view, false);
  assert.equal(global.page_location, "https://legibly.eu/tools/contrast");
  assert.equal(global.page_referrer, "https://external.test");
  assert.equal(global.allow_google_signals, false);
  assert.deepEqual(calls.find((args) => args[0] === "config")?.[2], global);
  assert.doesNotMatch(JSON.stringify(calls), /private|query=1/);
});

test("new public pricing is allowlisted while report links remain private", () => {
  assert.equal(
    publicAnalyticsPage("https://legibly.eu/pricing?private=1")?.location,
    "https://legibly.eu/pricing",
  );
  assert.equal(
    publicAnalyticsPage("https://legibly.eu/report/123#token=secret"),
    null,
  );
});

test("both apex domains measure only their own public guide index and omit internal referrers", () => {
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "production",
    LEGIBLY_INDEXABLE: "true",
    LEGIBLY_PUBLIC_DOMAINS_READY: "eu",
  };
  assert.equal(analyticsEnabled("legibly.eu", "G-TEST1234", env), true);
  assert.equal(analyticsEnabled("legibly.se", "G-TEST1234", env), false);
  assert.equal(publicAnalyticsPage("https://legibly.se/guider")?.locale, "sv");
  assert.equal(publicAnalyticsPage("https://legibly.eu/guides")?.locale, "en");
  assert.equal(publicAnalyticsPage("https://legibly.eu/guider"), null);
  for (const host of ["www.legibly.se", "www.legibly.eu"]) {
    assert.equal(publicAnalyticsPage(`https://${host}/`), null);
    assert.equal(analyticsReferrer(`https://${host}/private?secret=1`), "");
  }
});
