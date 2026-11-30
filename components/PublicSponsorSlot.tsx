import { Card } from "@/components/ui/card";
import "@/components/patterns/editorial.css";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { publicSponsor, type SponsorPlacement } from "@/lib/public-sponsor";

/** Place after public editorial content, outside inputs, results and private reports. */
export default function PublicSponsorSlot({
  pathname,
  placement,
  locale,
}: {
  pathname: string;
  placement: SponsorPlacement;
  locale: "sv" | "en";
}) {
  const sponsor = publicSponsor(pathname, placement);
  if (!sponsor) return null;
  const sv = locale === "sv";
  return (
    <aside aria-label={uiCopy("publicsponsorslot-sponsored-content", sv)}>
      <Card className="ui-sponsor">
        <p className="ui-sponsor-label">
          {uiCopy("publicsponsorslot-advertisement-sponsorship", sv)}
        </p>
        <p>
          <a href={sponsor.url} rel="sponsored noopener noreferrer">
            {sponsor.name}
          </a>
        </p>
        <p className="ui-editorial-space">{sponsor.text}</p>
      </Card>
    </aside>
  );
}
