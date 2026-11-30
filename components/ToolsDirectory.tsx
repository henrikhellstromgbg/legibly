"use client";
import { Card } from "@/components/ui/card";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SingleChoice } from "@/components/patterns/single-choice";
import { useId, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  toolPath,
  CATEGORIES,
  type ToolDefinition,
  type ToolLocale,
  type ToolCategory,
} from "@/lib/tool-registry";

function Preview({ tool }: { tool: ToolDefinition; lang: ToolLocale }) {
  return (
    <div className="lg-tool-mini lg-tool-mini-illustrated" aria-hidden="true">
      {tool.icon && (
        <Image
          src={`/tool-icons/${tool.icon}`}
          width={240}
          height={100}
          alt=""
          aria-hidden="true"
          unoptimized
          draggable={false}
        />
      )}
    </div>
  );
}
export default function ToolsDirectory({
  tools,
  lang,
}: {
  tools: ToolDefinition[];
  lang: ToolLocale;
}) {
  const id = useId(),
    sv = lang === "sv";
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("all");
  const filtered = useMemo(
    () =>
      tools.filter(
        (tool) =>
          (category === "all" || tool.category === category) &&
          `${tool.title[lang]} ${tool.description[lang]}`
            .toLocaleLowerCase(lang)
            .includes(query.trim().toLocaleLowerCase(lang)),
      ),
    [tools, category, query, lang],
  );
  return (
    <section
      id="tool-directory"
      tabIndex={-1}
      className="lg-tools-directory"
      aria-label={uiCopy("toolsdirectory-tools", sv)}
    >
      <div className="lg-catalogue-search lg-tools-search">
        <Label htmlFor={`${id}-query`}>
          {uiCopy("toolsdirectory-find-a-tool", sv)}
          <Input
            id={`${id}-query`}
            type="search"
            placeholder={uiCopy(
              "toolsdirectory-for-example-lix-or-contrast",
              sv,
            )}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
          />
        </Label>
      </div>
      <SingleChoice
        presentation="filter"
        className="lg-filter-chips"
        label={uiCopy("toolsdirectory-tool-type", sv)}
        value={category}
        onChange={setCategory}
        options={[
          { value: "all", label: uiCopy("toolsdirectory-all", sv) },
          { value: "text", label: uiCopy("toolsdirectory-text", sv) },
          { value: "colour", label: uiCopy("toolsdirectory-colour", sv) },
          { value: "website", label: uiCopy("toolsdirectory-web-page", sv) },
          {
            value: "documentation",
            label: uiCopy("toolsdirectory-your-checks", sv),
          },
        ]}
      />

      <p className="lg-catalogue-count" role="status">
        {filtered.length} {uiCopy("toolsdirectory-tools-2", sv)}
      </p>
      {!filtered.length ? (
        <p className="lg-catalogue-empty">
          {uiCopy(
            "toolsdirectory-no-tools-match-try-another-word-or-category",
            sv,
          )}
        </p>
      ) : (
        (Object.keys(CATEGORIES) as ToolCategory[]).map((group) => {
          const entries = filtered.filter((tool) => tool.category === group);
          return entries.length ? (
            <section
              className="lg-tool-category"
              key={group}
              aria-labelledby={`${id}-${group}`}
            >
              <h2 id={`${id}-${group}`}>{CATEGORIES[group][lang]}</h2>
              <div className="lg-tool-cards">
                {entries.map((tool) => (
                  <Card asChild key={tool.slug}>
                    <Link
                      prefetch={false}
                      href={toolPath(tool.slug)}
                      key={tool.slug}
                      className="lg-tool-card"
                    >
                      <Preview tool={tool} lang={lang} />
                      <div className="lg-tool-card-copy">
                        <h3>{tool.title[lang]}</h3>
                        <p>{tool.description[lang]}</p>
                      </div>
                    </Link>
                  </Card>
                ))}
              </div>
            </section>
          ) : null;
        })
      )}
    </section>
  );
}
