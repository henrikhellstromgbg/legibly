import { PUBLIC_HOSTS, siteRoute } from "./site-config.ts";
import { prepareMetric, type AggregateMetric } from "./measurement.ts";
import { TOOLS } from "./tool-registry.ts";

export const ANALYTICS_CONSENT_COOKIE = "legibly_analytics_consent_v1";
export type AnalyticsConsent = "unknown" | "granted" | "denied";
export type AnalyticsArticle = {
  path: string;
  locale: "sv" | "en";
  title: string;
  id: string;
};
export type AnalyticsPage = {
  path: string;
  location: string;
  title: string;
  locale: "sv" | "en";
  toolId?: number;
};
export type Gtag = (...args: unknown[]) => void;
export function validMeasurementId(value: unknown): value is string {
  return typeof value === "string" && /^G-[A-Z0-9]{4,20}$/.test(value);
}
export function readAnalyticsConsent(value?: string | null): AnalyticsConsent {
  return value === "granted" || value === "denied" ? value : "unknown";
}
export function analyticsConsentCookie(
  choice: Exclude<AnalyticsConsent, "unknown">,
) {
  return `${ANALYTICS_CONSENT_COOKIE}=${choice}; Path=/; Max-Age=15552000; SameSite=Lax; Secure`;
}

/** Allowlisted public destinations only: arbitrary paths, queries and fragments cannot become GA data. */
export function publicAnalyticsPage(
  raw: string,
  articles: readonly AnalyticsArticle[] = [],
): AnalyticsPage | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !(Object.values(PUBLIC_HOSTS) as readonly string[]).includes(url.hostname)
  )
    return null;
  const locale = url.hostname === PUBLIC_HOSTS.sv ? "sv" : "en",
    sv = locale === "sv";
  const inputPath =
    url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/";
  let path: string, title: string, toolId: number | undefined;
  if (inputPath === "/" || inputPath === "/tools/accessibility-scan") {
    path = "/";
    title = sv
      ? "Hitta tillgänglighetsproblem på din webbplats – Legibly"
      : "Find accessibility issues on your website – Legibly";
    toolId = 22;
  } else if (inputPath === "/tools") {
    path = inputPath;
    title = sv ? "Verktyg – Legibly" : "Tools – Legibly";
  } else if (inputPath === siteRoute(locale, "guides")) {
    path = inputPath;
    title = sv ? "Guider – Legibly" : "Guides – Legibly";
  } else if (inputPath === "/pricing") {
    path = inputPath;
    title = sv ? "Priser och planer | Legibly" : "Pricing and plans | Legibly";
  } else if (inputPath === "/privacy") {
    path = inputPath;
    title = sv ? "Integritet – Legibly" : "Privacy – Legibly";
  } else {
    const tool = TOOLS.find((item) => inputPath === `/tools/${item.slug}`);
    const article = articles.find(
      (item) => item.locale === locale && item.path === inputPath,
    );
    if (tool) {
      path = inputPath;
      title = `${tool.title[locale]} – Legibly`;
      toolId = tool.id;
    } else if (article) {
      path = article.path;
      title = `${article.title} – Legibly`;
    } else return null;
  }
  return {
    path,
    location: `${url.origin}${path}`,
    title,
    locale,
    ...(toolId ? { toolId } : {}),
  };
}
export function analyticsEnabled(
  host: string,
  id: unknown,
  env: Record<string, string | undefined>,
): boolean {
  if (
    !validMeasurementId(id) ||
    !(Object.values(PUBLIC_HOSTS) as readonly string[]).includes(host) ||
    env.LEGIBLY_INDEXABLE !== "true"
  )
    return false;
  if (
    env.VERCEL ? env.VERCEL_ENV !== "production" : env.NODE_ENV !== "production"
  )
    return false;
  return (env.LEGIBLY_PUBLIC_DOMAINS_READY || "")
    .split(",")
    .includes(host === PUBLIC_HOSTS.sv ? "se" : "eu");
}
export function analyticsReferrer(raw: string): string {
  try {
    const url = new URL(raw);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      Object.values(PUBLIC_HOSTS)
        .flatMap((host) => [host, `www.${host}`])
        .includes(url.hostname)
    )
      return "";
    return url.origin;
  } catch {
    return "";
  }
}
/** Explicit campaign fields prevent arbitrary incoming UTM values from being collected. */
export function analyticsAttribution(raw: string) {
  const referrer = analyticsReferrer(raw);
  const hostname = referrer
    ? new URL(referrer).hostname.replace(/^www\./, "")
    : "";
  const organic: Record<string, string> = {
    "google.com": "google",
    "google.se": "google",
    "google.co.uk": "google",
    "google.de": "google",
    "google.fr": "google",
    "google.es": "google",
    "google.it": "google",
    "google.no": "google",
    "google.dk": "google",
    "google.fi": "google",
    "bing.com": "bing",
    "duckduckgo.com": "duckduckgo",
    "search.yahoo.com": "yahoo",
    "search.brave.com": "brave",
    "ecosia.org": "ecosia",
    "baidu.com": "baidu",
  };
  return {
    campaign_source: organic[hostname] || hostname || "(direct)",
    campaign_medium: organic[hostname]
      ? "organic"
      : hostname
        ? "referral"
        : "(none)",
    campaign_name: "(not set)",
    campaign_id: "(not set)",
    campaign_content: "(not set)",
    campaign_term: "(not set)",
  };
}
export function analyticsPageParameters(page: AnalyticsPage, referrer: string) {
  return {
    page_location: page.location,
    page_path: page.path,
    page_title: page.title,
    page_referrer: analyticsReferrer(referrer),
    ...analyticsAttribution(referrer),
  };
}
export const DENIED_ANALYTICS_CONSENT = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
} as const;
export const GRANTED_ANALYTICS_CONSENT = {
  ...DENIED_ANALYTICS_CONSENT,
  analytics_storage: "granted",
} as const;
export function analyticsConfiguration(page: AnalyticsPage, referrer: string) {
  return {
    ...analyticsPageParameters(page, referrer),
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: "none",
    cookie_prefix: "legibly",
    cookie_expires: 15552000,
    cookie_update: false,
    cookie_flags: "SameSite=Lax;Secure",
  };
}

/** Safe global defaults must precede js: connected tags can initialise before config. */
export function initialiseAnalyticsTag(
  send: Gtag,
  id: string,
  page: AnalyticsPage,
  referrer: string,
) {
  const config = analyticsConfiguration(page, referrer);
  send("consent", "default", DENIED_ANALYTICS_CONSENT);
  send("set", config);
  send("set", "ads_data_redaction", true);
  send("consent", "update", GRANTED_ANALYTICS_CONSENT);
  send("js", new Date());
  send("config", id, config);
}

export function createAnalyticsSession(
  id: string,
  options: {
    send: Gtag;
    page: () => AnalyticsPage | null;
    referrer: () => string;
  },
) {
  if (!validMeasurementId(id))
    throw new Error("Invalid GA measurement identifier.");
  let consent = false,
    lastLocation = "";
  const params = (page: AnalyticsPage) => ({
    ...analyticsPageParameters(page, options.referrer()),
    send_to: id,
  });
  const view = () => {
    const page = options.page();
    if (!consent || !page) return false;
    if (lastLocation === page.location) return true;
    options.send("set", analyticsPageParameters(page, options.referrer()));
    options.send("event", "page_view", params(page));
    if (page.toolId)
      options.send("event", "tool_open", {
        ...params(page),
        locale: page.locale,
        tool_id: page.toolId,
      });
    lastLocation = page.location;
    return true;
  };
  return {
    setConsent(value: boolean) {
      if (!value) lastLocation = "";
      consent = value;
    },
    view,
    record(input: unknown) {
      const metric = prepareMetric(input),
        page = options.page();
      if (!metric || !page || !view()) return false;
      const { event, toolId, articleId, ...safe } =
        metric as AggregateMetric & { toolId?: number; articleId?: string };
      options.send("event", event, {
        ...params(page),
        ...safe,
        ...(toolId ? { tool_id: toolId } : {}),
        ...(articleId ? { article_id: articleId } : {}),
      });
      return true;
    },
  };
}

type MetricSink = (metric: AggregateMetric) => boolean;
let activeSink: MetricSink | null = null;
/** Local, already-sanitised events. No event queue, input values or pre-consent backfill. */
export function subscribeAnalytics(sink: MetricSink) {
  activeSink = sink;
  return () => {
    if (activeSink === sink) activeSink = null;
  };
}
export function trackMetric(input: unknown): boolean {
  const metric = prepareMetric(input);
  return !!metric && !!activeSink && activeSink(metric);
}
