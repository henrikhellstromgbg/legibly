import { PUBLIC_HOSTS } from "./site-config.ts";
import type { Language } from "./site-config.ts";
export {
  CONTACT_EMAIL,
  PUBLIC_HOSTS,
  SITE_ROUTES,
  siteOrigin,
  siteRoute,
} from "./site-config.ts";
export type { Language, SiteRoute } from "./site-config.ts";
export {
  localeForHeaders,
  indexableHost,
  publicDomainsReady,
} from "./hosts.ts";

export function siteLanguage(host: string): Language {
  return [PUBLIC_HOSTS.en, `www.${PUBLIC_HOSTS.en}`].includes(
    host.split(":")[0].toLowerCase(),
  )
    ? "en"
    : "sv";
}
export const LEGAL_SOURCES = [
  {
    title: "PTS",
    url: "https://pts.se/digital-inkludering/lagen-om-vissa-produkters-och-tjansters-tillganglighet",
  },
  {
    title: "SFS 2023:254 §§ 2, 4, 10 och övergångsbestämmelser",
    url: "https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2023254-om-vissa-produkters-och-tjansters_sfs-2023-254/",
  },
];
export const LEGAL_COPY = {
  sv: "Tillgänglighetskraven började gälla den 28 juni 2025 för vissa produkter och konsumenttjänster, bland annat e-handel. Alla företagswebbplatser omfattas inte. Tjänster som tillhandahålls av mikroföretag är undantagna från kraven i den här lagen: färre än tio anställda och högst två miljoner euro i årsomsättning eller balansomslutning. Övergångsregler gäller för bland annat vissa äldre avtal och produkter. Andra tillgänglighetskrav kan också gälla. En skanning avgör inte juridisk efterlevnad.",
  en: "EAA requirements began applying on 28 June 2025 to specified products and consumer services, including e-commerce. They do not cover every business website. Services supplied by microenterprises are exempt from this Act’s requirements: fewer than ten employees and annual turnover or annual balance-sheet total of no more than €2 million. Transitional provisions apply to certain existing contracts and products. Other accessibility obligations may also apply. A scan cannot determine legal compliance.",
};
