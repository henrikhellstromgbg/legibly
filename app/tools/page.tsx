import { pageCopy } from "@/lib/i18n/page-copy";
import { MarkedText } from "@/components/patterns/marked-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { socialMetadata } from "@/lib/social";
import { headers } from "next/headers";
import ToolsDirectory from "@/components/ToolsDirectory";
import { availableTools } from "@/lib/tool-registry";
import { localeForHeaders, siteOrigin, publicDomainsReady } from "@/lib/site";
import "@/components/patterns/catalogue.css";

export async function generateMetadata() {
  const lang = localeForHeaders(await headers());
  const title = uiCopy(
    "tools-page-free-readability-and-accessibility-tools-legibly",
    lang === "sv",
  );
  const description = uiCopy(
    "tools-page-tools-for-writing-contrast-and-website-accessibility-choose-a-tool-and-try-it-immedi",
    lang === "sv",
  );
  return {
    title,
    description,
    ...socialMetadata(lang, title, description, "/tools"),
    alternates: {
      canonical: `${siteOrigin(lang)}/tools`,
      languages: Object.fromEntries(
        publicDomainsReady().map((locale) => [
          locale,
          `${siteOrigin(locale)}/tools`,
        ]),
      ),
    },
  };
}
export default async function Page() {
  const lang = localeForHeaders(await headers()),
    sv = lang === "sv";
  return (
    <main className="lg-catalogue-page" lang={lang}>
      <a className="legibly-skip-link" href="#tool-directory">
        {uiCopy("tools-page-skip-to-tools", sv)}
      </a>
      <section className="lg-catalogue-intro lg-catalogue-container">
        <h1>
          <MarkedText>{pageCopy[lang].tools}</MarkedText>
        </h1>
        <p>
          {uiCopy(
            "tools-page-text-tools-run-in-your-browser-nothing-is-saved",
            sv,
          )}
        </p>
      </section>
      <div className="lg-catalogue-main lg-catalogue-container">
        <ToolsDirectory tools={availableTools()} lang={lang} />
      </div>
    </main>
  );
}
