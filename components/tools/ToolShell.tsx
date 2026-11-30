import { uiCopy } from "@/lib/i18n/ui-copy";
import Link from "next/link";
import PublicSponsorSlot from "@/components/PublicSponsorSlot";
import { publishedArticles, articlePath } from "@/lib/articles";
import type { ReactNode } from "react";
import type { ToolDefinition, ToolLocale } from "@/lib/tool-registry";
import "@/components/patterns/catalogue.css";

export default function ToolShell({
  tool,
  lang,
  children,
}: {
  tool: ToolDefinition;
  lang: ToolLocale;
  children: ReactNode;
}) {
  const sv = lang === "sv",
    articles = publishedArticles(lang)
      .filter((article) => article.relatedTools.includes(tool.slug))
      .slice(0, 3);
  const words = (tool.pageTitle?.[lang] ?? tool.title[lang]).split(" "),
    last = words.pop();
  return (
    <main className="lg-catalogue-page" lang={lang}>
      <a className="legibly-skip-link" href="#tool-input">
        {uiCopy("tools-toolshell-skip-to-tool", sv)}
      </a>
      <section className="lg-catalogue-intro lg-catalogue-container">
        <h1>
          {words.length ? `${words.join(" ")} ` : ""}
          <mark className="lg-highlight">{last}</mark>
        </h1>
        <p>{tool.intro?.[lang] ?? tool.description[lang]}</p>
      </section>
      <div className="lg-catalogue-main lg-catalogue-container tool-page">
        <div id="tool-input" tabIndex={-1} className="outline-none">
          {children}
        </div>
        {articles.length > 0 && (
          <section className="lg-related-guides">
            <h2>{uiCopy("tools-toolshell-explanations-and-examples", sv)}</h2>
            <ul>
              {articles.map((article) => (
                <li key={article.id}>
                  <Link href={articlePath(article)}>{article.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <PublicSponsorSlot
          pathname={`/tools/${tool.slug}`}
          placement="tool-footer"
          locale={lang}
        />
      </div>
    </main>
  );
}
