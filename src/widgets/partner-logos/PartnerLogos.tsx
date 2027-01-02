import { env } from "@/shared/config/env";
import { Container } from "@/shared/ui/Container";

import { PARTNER_LOGOS_KEY, type PartnerLogosSetting, toPartnerLogos } from "./partner-logos";
import { PartnerLogosContent } from "./PartnerLogosContent";

async function getPartnerLogos() {
  try {
    const res = await fetch(`${env.apiBaseUrl}/site-contents/${PARTNER_LOGOS_KEY}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    const value = json?.data?.value as Partial<PartnerLogosSetting> | undefined;
    const partners = toPartnerLogos(value);
    if (partners.length === 0) return null;
    return { titleId: value?.title_id?.trim() ?? "", titleEn: value?.title_en?.trim() ?? "", partners };
  } catch {
    return null;
  }
}

export async function PartnerLogos() {
  const data = await getPartnerLogos();
  // Hidden until at least one logo is saved in admin.
  if (!data) return null;

  return (
    <section className="bg-background py-14">
      <Container>
        <PartnerLogosContent titleId={data.titleId} titleEn={data.titleEn} partners={data.partners} />
      </Container>
    </section>
  );
}
