import { uiCopy } from "@/lib/i18n/ui-copy";
import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { requestHost } from "@/lib/hosts";
import { cookies, headers } from "next/headers";
import {
  localeForHeaders,
  indexableHost,
  publicDomainsReady,
  siteOrigin,
} from "@/lib/site";
import "./globals.css";
import "@/components/patterns/site.css";
import Analytics from "@/components/Analytics";
import {
  ANALYTICS_CONSENT_COOKIE,
  analyticsEnabled,
  readAnalyticsConsent,
} from "@/lib/analytics";
import { publishedArticles, articlePath } from "@/lib/articles";
import { TextWorkspaceProvider } from "@/components/tools/TextWorkspace";
import { WebsiteWorkspaceProvider } from "@/components/tools/WebsiteWorkspace";

const atkinson = Atkinson_Hyperlegible({
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-atkinson",
});

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") || "";
  const lang = localeForHeaders(await headers());
  const index = indexableHost(host);
  return {
    title: uiCopy(
      "layout-legibly-tools-for-clearer-writing-and-better-websites",
      lang === "sv",
    ),
    description: uiCopy(
      "layout-free-tools-for-accessibility-contrast-and-clear-writing-check-a-page-improve-your-text-o",
      lang === "sv",
    ),
    metadataBase: new URL(siteOrigin(lang)),
    referrer: "strict-origin",
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      other: process.env.BING_SITE_VERIFICATION
        ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
        : undefined,
    },
    alternates: {
      canonical: siteOrigin(lang),
      languages: Object.fromEntries(
        publicDomainsReady().map((locale) => [locale, siteOrigin(locale)]),
      ),
    },
    robots: { index: index, follow: index },
  };
}
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const lang = localeForHeaders(requestHeaders);
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || null;
  const enabled = analyticsEnabled(
    requestHeaders.get("host") || "",
    measurementId,
    process.env,
  );
  const previewConsentUI =
    process.env.VERCEL_ENV === "preview" ||
    (!process.env.VERCEL && process.env.LEGIBLY_PREVIEW_CONSENT_UI === "true");
  const initialConsent = readAnalyticsConsent(
    (await cookies()).get(ANALYTICS_CONSENT_COOKIE)?.value,
  );
  const articles = (["sv", "en"] as const).flatMap((locale) =>
    publishedArticles(locale).map((article) => ({
      path: articlePath(article),
      title: article.title,
      locale,
      id: article.id,
    })),
  );
  const publicHost =
    requestHost(requestHeaders.get("host") || "localhost")?.kind === "public";
  return (
    <html lang={lang} className={atkinson.variable}>
      <body>
        <SiteHeader lang={lang} publicHost={publicHost} articles={articles} />
        <div id="legibly-main" tabIndex={-1}>
          <TextWorkspaceProvider>
            <WebsiteWorkspaceProvider>{children}</WebsiteWorkspaceProvider>
          </TextWorkspaceProvider>
        </div>
        <SiteFooter lang={lang} publicHost={publicHost} articles={articles}>
          <Analytics
            measurementId={measurementId}
            enabled={enabled}
            previewConsentUI={previewConsentUI}
            initialConsent={initialConsent}
            articles={articles}
            lang={lang}
          />
        </SiteFooter>
      </body>
    </html>
  );
}
