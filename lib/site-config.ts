/** Public identity shared by routing, host validation and privacy-safe analytics. */
export type Language = "sv" | "en";
export const PUBLIC_HOSTS = {
  sv: "legibly.se",
  en: "legibly.eu",
} as const satisfies Record<Language, string>;

export const CONTACT_EMAIL = "info@legibly.eu";
export const SITE_ROUTES = {
  sv: { guides: "/guider", readability: "/tools/lix" },
  en: { guides: "/guides", readability: "/tools/readability" },
} as const;
export type SiteRoute = keyof typeof SITE_ROUTES.sv;

export function siteRoute(locale: Language, route: SiteRoute) {
  return SITE_ROUTES[locale][route];
}
export function siteOrigin(locale: Language) {
  return `https://${PUBLIC_HOSTS[locale]}`;
}
