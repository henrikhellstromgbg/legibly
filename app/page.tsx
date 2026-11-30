import { MarkedText } from "@/components/patterns/marked-text";
import { sharedText } from "@/lib/i18n/shared-text";
import { pageCopy } from "@/lib/i18n/page-copy";
import { Card } from "@/components/ui/card";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { Button } from "@/components/ui/button";
import { socialMetadata } from "@/lib/social";
import { headers } from "next/headers";
import Link from "next/link";
import ScanLauncher from "@/components/ScanLauncher";
import { urlToolsAvailable } from "@/lib/tool-registry";
import { localeForHeaders, siteRoute } from "@/lib/site";

export async function generateMetadata() {
  const locale = localeForHeaders(await headers()),
    sv = locale === "sv";
  const title = uiCopy(
    "page-find-accessibility-issues-on-your-website-legibly",
    sv,
  );
  const description = uiCopy(
    "page-scan-a-page-for-common-accessibility-problems-see-what-needs-attention-and-get-guidance-on",
    sv,
  );
  return {
    title,
    description,
    ...socialMetadata(locale, title, description, "/"),
  };
}
export default async function Home() {
  const lang = localeForHeaders(await headers()),
    sv = lang === "sv",
    hero = pageCopy[lang].hero,
    guides = siteRoute(lang, "guides");
  const checks = uiCopy("home-scan-checks", sv);
  return (
    <main lang={lang}>
      <section className="lg-hero" aria-labelledby="home-title">
        <h1 id="home-title">
          <MarkedText>{hero}</MarkedText>
        </h1>
        <p>
          {uiCopy(
            "page-free-page-scan-no-account-no-email-see-what-needs-attention",
            sv,
          )}
        </p>
        {urlToolsAvailable() ? (
          <ScanLauncher lang={lang} />
        ) : (
          <Card asChild>
            <p className="lg-card">
              {uiCopy(
                "page-scanning-is-not-enabled-in-this-environment-the-local-tools-work-immediately",
                sv,
              )}{" "}
              <Link href="/tools">{uiCopy("page-open-tools", sv)}</Link>
            </p>
          </Card>
        )}
      </section>
      <section className="lg-checks-band">
        <div className="lg-container lg-section">
          <h2>{uiCopy("page-what-the-scan-checks", sv)}</h2>
          <div className="lg-check-grid">
            {checks.map(([title, description, visual]) => (
              <Card asChild layout="media" key={title}>
                <article className="lg-check-card">
                  <div
                    className={`lg-mini lg-mini-${title === checks[0][0] ? "headings" : title === checks[1][0] ? "image" : title === checks[2][0] ? "form" : title === checks[3][0] ? "link" : "text"}`}
                    aria-hidden="true"
                  >
                    {title === checks[0][0] ? (
                      <>
                        <span>{sharedText["page-h1"]}</span>
                        <span>›</span>
                        <span>{sharedText["page-h2"]}</span>
                        <span>›</span>
                        <mark className="lg-highlight">
                          {sharedText["page-h4"]}
                        </mark>
                      </>
                    ) : title === checks[1][0] ? (
                      <div className="lg-mini-picture">
                        <code className="lg-highlight">
                          {sharedText["page-alt"]}
                        </code>
                      </div>
                    ) : title === checks[2][0] ? (
                      <div className="lg-mini-form-shape">
                        <i />
                        <span />
                      </div>
                    ) : title === checks[3][0] ? (
                      <span className="lg-highlight">{visual}</span>
                    ) : (
                      <>
                        <svg
                          width="56"
                          height="48"
                          viewBox="0 0 56 48"
                          aria-hidden="true"
                          focusable="false"
                        >
                          <path
                            d="M4 38 17 7 30 38M9 27h16M49 24c-2-7-14-7-14 4s12 13 14 4m0-12v18"
                            fill="none"
                            stroke="var(--lg-input-border)"
                            strokeWidth="5"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>{sharedText["page-aa"]}</span>
                      </>
                    )}
                  </div>
                  <div className="lg-check-copy">
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </article>
              </Card>
            ))}
          </div>
        </div>
      </section>
      <section className="lg-dark-band">
        <div className="lg-container lg-section lg-how-grid">
          <h2>{uiCopy("page-how-it-works", sv)}</h2>
          <ol className="lg-steps">
            {uiCopy("home-scan-steps", sv).map(([title, body], i) => (
              <li key={title}>
                <span className="lg-step-number">{i + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="lg-container lg-section">
        <div className="lg-section-heading">
          <h2>{uiCopy("page-tools-for-the-fixes", sv)}</h2>
        </div>
        <div className="lg-card-grid">
          {[
            [
              "/tools/contrast",
              uiCopy("page-colour-contrast", sv),
              uiCopy("page-test-text-and-background-pairs", sv),
            ],
            [
              siteRoute(lang, "readability"),
              uiCopy("page-text-readability", sv),
              uiCopy("page-check-words-sentences-and-text-length", sv),
            ],
            [
              guides,
              uiCopy("page-practical-guides", sv),
              uiCopy("page-practical-examples-for-common-fixes", sv),
            ],
          ].map(([href, title, body]) => (
            <Card asChild key={href}>
              <Link href={href} key={href} className="lg-card">
                <h3>{title}</h3>
                <p>{body}</p>
              </Link>
            </Card>
          ))}
        </div>
        <div className="ui-section-action">
          <Button asChild size="control">
            <Link href="/tools">{uiCopy("page-all-tools", sv)}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
