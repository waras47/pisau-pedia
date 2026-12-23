/** Site content key edited in admin → Konten Website → "Logo Partner". */
export const PARTNER_LOGOS_KEY = "partner_logos";

export interface PartnerLogo {
  /** Partner name; used as the image alt text and tooltip. */
  name: string;
  /** Uploaded logo image URL. */
  logo: string;
  /** Optional partner website (https://…). */
  url: string;
}

export interface PartnerLogosSetting {
  title_id: string;
  title_en: string;
  partners: PartnerLogo[];
}

export const DEFAULT_PARTNER_TITLE = { id: "Partner Kami", en: "Our Partners" };

export function isHttpUrl(value: string | undefined): boolean {
  return /^https?:\/\/\S+$/i.test((value ?? "").trim());
}

/** Keeps partners that have a logo; names and links are trimmed, invalid links dropped. */
export function toPartnerLogos(value: unknown): PartnerLogo[] {
  const list = (value as Partial<PartnerLogosSetting> | undefined)?.partners;
  if (!Array.isArray(list)) return [];
  return list.flatMap((p) => {
    const logo = typeof p?.logo === "string" ? p.logo.trim() : "";
    if (!logo) return [];
    const name = typeof p?.name === "string" ? p.name.trim() : "";
    const url = typeof p?.url === "string" && isHttpUrl(p.url) ? p.url.trim() : "";
    return [{ name, logo, url }];
  });
}
