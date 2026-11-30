"use client";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  analyticsConsentCookie,
  createAnalyticsSession,
  initialiseAnalyticsTag,
  publicAnalyticsPage,
  subscribeAnalytics,
  trackMetric,
  validMeasurementId,
  type AnalyticsArticle,
  type AnalyticsConsent,
  type Gtag,
} from "@/lib/analytics";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: Gtag;
} & Partial<Record<`ga-disable-${string}`, boolean>>;
function clearAnalyticsCookies() {
  for (const raw of document.cookie.split(";")) {
    const name = raw.trim().split("=")[0];
    if (!/^(?:legibly_ga(?:_|$)|_ga(?:_|$))/.test(name)) continue;
    for (const domain of [
      "",
      `; Domain=${window.location.hostname}`,
      `; Domain=.${window.location.hostname}`,
    ])
      document.cookie = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax${domain}`;
  }
}

/** Basic consent mode: the Google library is never requested before acceptance. */
export default function Analytics({
  measurementId,
  enabled,
  initialConsent,
  articles,
  lang,
  previewConsentUI = false,
}: {
  measurementId: string | null;
  enabled: boolean;
  initialConsent: AnalyticsConsent;
  articles: AnalyticsArticle[];
  lang: "sv" | "en";
  previewConsentUI?: boolean;
}) {
  const pathname = usePathname(),
    sv = lang === "sv";
  const [consent, setConsent] = useState(initialConsent),
    [settingsOpen, setSettingsOpen] = useState(initialConsent === "unknown");
  const settingsButton = useRef<HTMLButtonElement>(null),
    banner = useRef<HTMLElement>(null),
    spacer = useRef<HTMLDivElement>(null),
    configured = useRef(false);
  const runtime = useRef<ReturnType<typeof createAnalyticsSession> | null>(
    null,
  );
  const publicPath =
    pathname === "/" ||
    pathname === "/pricing" ||
    pathname === "/privacy" ||
    pathname === "/tools" ||
    /^\/tools\/[a-z0-9-]+$/.test(pathname) ||
    /^\/(?:guides|guider)(?:\/[a-z0-9-]+)?$/.test(pathname);
  const active =
    enabled &&
    !!measurementId &&
    validMeasurementId(measurementId) &&
    publicPath;
  const consentUIEligible = publicPath && (active || previewConsentUI);
  const previewOnly = previewConsentUI && !active;

  useEffect(() => {
    if (!measurementId || !validMeasurementId(measurementId)) return;
    const target = window as unknown as AnalyticsWindow;
    const page = () => publicAnalyticsPage(window.location.href, articles);
    if (!active || consent !== "granted" || !page()) {
      target[`ga-disable-${measurementId}`] = true;
      runtime.current?.setConsent(false);
      return;
    }
    target[`ga-disable-${measurementId}`] = false;
    target.dataLayer ||= [];
    // Google’s command queue expects an arguments object for each command.
    target.gtag ||= function () {
      // eslint-disable-next-line prefer-rest-params
      target.dataLayer!.push(arguments);
    };
    const send = target.gtag;
    if (!configured.current) {
      initialiseAnalyticsTag(send, measurementId, page()!, document.referrer);
      configured.current = true;
      const script = document.createElement("script");
      script.id = "legibly-google-analytics";
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.appendChild(script);
    }
    runtime.current ||= createAnalyticsSession(measurementId, {
      send,
      page,
      referrer: () => document.referrer,
    });
    runtime.current.setConsent(true);
    runtime.current.view();
    const unsubscribe = subscribeAnalytics(
      (metric) => runtime.current?.record(metric) ?? false,
    );
    const onArticleClick = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>(
              "a[data-analytics-article][data-analytics-tool]",
            )
          : null;
      if (!anchor || anchor.origin !== window.location.origin) return;
      trackMetric({
        event: "article_to_tool",
        locale: lang,
        toolId: Number(anchor.dataset.analyticsTool),
        articleId: anchor.dataset.analyticsArticle,
      });
    };
    document.addEventListener("click", onArticleClick);
    return () => {
      unsubscribe();
      document.removeEventListener("click", onArticleClick);
    };
  }, [active, consent, measurementId, articles, lang, pathname]);

  useEffect(() => {
    if (!consentUIEligible || !settingsOpen || !banner.current) return;
    const root = document.documentElement,
      before = root.style.scrollPaddingBottom;
    const apply = () => {
      const height = `${banner.current!.getBoundingClientRect().height + 24}px`;
      root.style.scrollPaddingBottom = height;
      if (spacer.current) spacer.current.style.height = height;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(banner.current);
    return () => {
      observer.disconnect();
      root.style.scrollPaddingBottom = before;
    };
  }, [consentUIEligible, settingsOpen]);

  if (!consentUIEligible) return null;
  function choose(choice: "granted" | "denied") {
    document.cookie = analyticsConsentCookie(choice);
    setConsent(choice);
    setSettingsOpen(false);
    if (choice === "denied" && measurementId) {
      const target = window as unknown as AnalyticsWindow;
      target[`ga-disable-${measurementId}`] = true;
      runtime.current?.setConsent(false);
      clearAnalyticsCookies();
      // A fresh document removes Google's timers/listeners after withdrawal.
      if (configured.current) {
        document.getElementById("legibly-google-analytics")?.remove();
        window.location.reload();
        return;
      }
    }
    requestAnimationFrame(() => settingsButton.current?.focus());
  }
  return (
    <div lang={lang} className="legibly-consent-controls">
      <Button
        variant="footer"
        size="inline"
        ref={settingsButton}
        type="button"
        className="legibly-consent-settings"
        aria-expanded={settingsOpen}
        aria-controls={settingsOpen ? "legibly-analytics-consent" : undefined}
        onClick={() => setSettingsOpen((open) => !open)}
      >
        {uiCopy("analytics-cookie-settings", sv)}
      </Button>
      {settingsOpen && (
        <>
          <div
            ref={spacer}
            aria-hidden="true"
            className="legibly-consent-spacer"
          />
          <section
            ref={banner}
            id="legibly-analytics-consent"
            aria-label={uiCopy("analytics-optional-traffic-analytics", sv)}
            className="legibly-consent-banner"
          >
            <p className="legibly-consent-copy">
              {uiCopy(
                "analytics-we-use-google-analytics-if-you-accept-analytics-cookies",
                sv,
              )}
              <Link href="/privacy">{uiCopy("analytics-learn-more", sv)}</Link>.
            </p>
            <div className="legibly-consent-actions">
              <Button
                variant="dark"
                size="sm"
                type="button"
                onClick={() => choose("granted")}
              >
                {uiCopy("analytics-accept-analytics", sv)}
              </Button>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => choose("denied")}
              >
                {uiCopy("analytics-reject-analytics", sv)}
              </Button>
            </div>
          </section>
        </>
      )}
      <span className="sr-only" role="status">
        {previewOnly && consent !== "unknown"
          ? uiCopy("analytics-your-choice-is-saved-no-visitor-data-is-sent", sv)
          : consent === "denied"
            ? uiCopy("analytics-traffic-analytics-is-off", sv)
            : consent === "granted"
              ? uiCopy("analytics-traffic-analytics-is-allowed", sv)
              : ""}
      </span>
    </div>
  );
}
