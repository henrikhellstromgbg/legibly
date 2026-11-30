"use client";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { CONTACT_EMAIL, SITE_ROUTES, siteOrigin, siteRoute } from "@/lib/site";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { AnalyticsArticle } from "@/lib/analytics";

type Props = {
  lang: "sv" | "en";
  publicHost: boolean;
  articles?: AnalyticsArticle[];
};
function languageLink(
  path: string,
  { lang, publicHost, articles = [] }: Props,
) {
  const other = lang === "sv" ? "en" : "sv";
  const article = articles.find(
    (item) => item.locale === lang && item.path === path,
  );
  let target = article
    ? articles.find((item) => item.id === article.id && item.locale === other)
        ?.path || siteRoute(other, "guides")
    : path;
  for (const route of ["guides", "readability"] as const) {
    if (Object.values(SITE_ROUTES).some((routes) => routes[route] === path))
      target = siteRoute(other, route);
  }
  if (/^\/(report|results|share|dashboard|verify-email)(\/|$)/.test(path))
    target = "/";
  return publicHost
    ? `${siteOrigin(other)}${target}`
    : `${target}?lang=${other}`;
}
export function SiteHeader(props: Props) {
  const path = usePathname(),
    sv = props.lang === "sv";
  const section = path.startsWith("/tools")
    ? "tools"
    : /^\/(guides|guider)/.test(path)
      ? "guides"
      : path === "/pricing"
        ? "pricing"
        : path === "/" || path.startsWith("/report/")
          ? "scan"
          : "";
  return (
    <>
      <a
        href="#legibly-main"
        className="legibly-skip-link"
        onClick={(event) => {
          event.preventDefault();
          const target = document.getElementById("legibly-main");
          target?.focus();
          target?.scrollIntoView();
        }}
      >
        {uiCopy("sitechrome-skip-to-content", sv)}
      </a>
      <header className="lg-site-header">
        <nav
          className="lg-container lg-site-nav"
          aria-label={uiCopy("sitechrome-main-navigation", sv)}
        >
          <Link
            className="lg-logo"
            href="/"
            aria-label={uiCopy("sitechrome-legibly-home", sv)}
          >
            <Image
              src="/legibly-logo.svg"
              alt=""
              width={329}
              height={104}
              className="lg-logo-image"
              unoptimized
              priority
            />
          </Link>
          <div className="lg-nav-links">
            {[
              ["scan", "/", uiCopy("sitechrome-scan", sv)],
              ["tools", "/tools", uiCopy("sitechrome-tools", sv)],
              [
                "guides",
                siteRoute(props.lang, "guides"),
                uiCopy("sitechrome-guides", sv),
              ],
            ].map(([key, href, title]) => (
              <Link
                key={key}
                href={href}
                aria-current={section === key ? "page" : undefined}
              >
                {title}
              </Link>
            ))}
          </div>
          <a
            className="lg-language"
            href={languageLink(path, props)}
            hrefLang={sv ? "en" : "sv"}
            lang={sv ? "en" : "sv"}
          >
            {uiCopy("sitechrome-svenska", sv)}
          </a>
        </nav>
      </header>
    </>
  );
}
export function SiteFooter(props: Props & { children?: ReactNode }) {
  const path = usePathname(),
    sv = props.lang === "sv";
  return (
    <footer className="lg-site-footer">
      <div className="lg-container lg-footer-inner">
        <nav aria-label={uiCopy("sitechrome-footer", sv)}>
          <Button asChild variant="footer" size="inline">
            <Link href="/privacy">{uiCopy("sitechrome-privacy", sv)}</Link>
          </Button>
          <Button asChild variant="footer" size="inline">
            <a href={`mailto:${CONTACT_EMAIL}`}>
              {uiCopy("sitechrome-contact", sv)}
            </a>
          </Button>
          <Button asChild variant="footer" size="inline">
            <a
              href={languageLink(path, props)}
              hrefLang={sv ? "en" : "sv"}
              lang={sv ? "en" : "sv"}
            >
              {uiCopy("sitechrome-svenska", sv)}
            </a>
          </Button>
          {props.children}
        </nav>
      </div>
    </footer>
  );
}
