import { sharedText } from "@/lib/i18n/shared-text";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { socialMetadata } from "@/lib/social";
import type { Metadata } from "next";
import { headers } from "next/headers";
import {
  CONTACT_EMAIL,
  localeForHeaders,
  publicDomainsReady,
  siteOrigin,
} from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const locale = localeForHeaders(await headers());
  const title = uiCopy(
    "privacy-page-privacy-and-cookies-legibly",
    locale === "sv",
  );
  const description = uiCopy(
    "privacy-page-how-legibly-handles-text-scan-reports-and-optional-traffic-analytics-contact-detai",
    locale === "sv",
  );
  return {
    title,
    description,
    ...socialMetadata(locale, title, description, "/privacy"),
    alternates: {
      canonical: `${siteOrigin(locale)}/privacy`,
      languages: Object.fromEntries(
        publicDomainsReady().map((language) => [
          language,
          `${siteOrigin(language)}/privacy`,
        ]),
      ),
    },
  };
}

export default async function PrivacyPage() {
  const locale = localeForHeaders(await headers()),
    sv = locale === "sv";
  return (
    <main className="legibly-shell" lang={locale}>
      <a className="legibly-skip-link" href="#privacy">
        {uiCopy("privacy-page-skip-to-privacy-information", sv)}
      </a>

      <article id="privacy" className="legibly-content legibly-stack editorial">
        <h1>{uiCopy("privacy-page-privacy-and-cookies", sv)}</h1>
        <p>
          {uiCopy(
            "privacy-page-you-can-use-the-free-tools-without-accepting-traffic-analytics-google-analytics-lo",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-henrik-hellstr-m-is-the-controller-responsible-for-legibly-send-privacy-questions-",
            sv,
          )}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>

        <h2 id="tools">
          {uiCopy("privacy-page-text-tools-and-website-scanning", sv)}
        </h2>
        <p>
          {uiCopy(
            "privacy-page-browser-calculations-such-as-word-counting-lix-and-contrast-do-not-require-sending",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-when-you-scan-a-website-we-process-its-address-page-content-and-technical-evidence",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-free-scan-jobs-and-reports-expire-after-24-hours-reports-belonging-to-an-account-e",
            sv,
          )}
        </p>

        <h2 id="analytics">
          {uiCopy("privacy-page-optional-traffic-analytics", sv)}
        </h2>
        <p>
          {uiCopy(
            "privacy-page-with-your-consent-we-use-google-analytics-to-understand-which-public-pages-and-too",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-google-receives-technical-connection-information-when-your-browser-contacts-its-se",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-your-choice-is-saved-in-the-legibly-analytics-consent-v1-cookie-for-up-to-six-mont",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-use-the-analytics-settings-button-at-the-bottom-of-public-pages-to-change-or-withd",
            sv,
          )}
        </p>

        <h2 id="operations">
          {uiCopy("privacy-page-operations-accounts-and-storage", sv)}
        </h2>
        <p>
          {uiCopy(
            "privacy-page-vercel-provides-application-hosting-and-the-isolated-scanning-environment-neon-pro",
            sv,
          )}
          <a href="https://vercel.com/legal/privacy-policy">
            {sharedText["privacy-page-vercel"]}
          </a>
          ,{" "}
          <a href="https://neon.com/privacy-policy">
            {sharedText["privacy-page-neon"]}
          </a>
          ,{" "}
          <a href="https://policies.google.com/privacy">
            {sharedText["privacy-page-google"]}
          </a>
          .
        </p>
        <p>
          {uiCopy(
            "privacy-page-to-deliver-scans-and-account-features-you-request-we-process-the-data-needed-to-pr",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-technical-logs-and-limited-usage-counters-support-security-troubleshooting-and-abu",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-the-legal-basis-is-consent-for-optional-analytics-contract-where-processing-is-nec",
            sv,
          )}
        </p>

        <h2 id="rights">{uiCopy("privacy-page-your-rights", sv)}</h2>
        <p>
          {uiCopy(
            "privacy-page-you-may-request-access-correction-or-deletion-of-your-personal-data-and-where-the-",
            sv,
          )}
        </p>
        <p>
          {uiCopy(
            "privacy-page-you-may-lodge-a-complaint-with-the-swedish-supervisory-authority",
            sv,
          )}
          <a href="https://www.imy.se/">
            {uiCopy(
              "privacy-page-the-swedish-authority-for-privacy-protection-imy",
              sv,
            )}
          </a>
          {uiCopy(
            "privacy-page-or-the-supervisory-authority-where-you-live",
            sv,
          )}
        </p>
      </article>
    </main>
  );
}
