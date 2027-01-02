/** Site content key edited in admin → Konten Website → "Link Marketplace". */
export const MARKETPLACE_LINKS_KEY = "marketplace_links";

export interface MarketplaceLink {
  /** Shown as typed, e.g. "Tokopedia". */
  name: string;
  /** Store page on that marketplace (https://…). */
  url: string;
  /** Optional uploaded logo; overrides the built-in Tokopedia/Shopee logos. */
  logo?: string;
}

export interface MarketplaceLinksSetting {
  links: MarketplaceLink[];
}

/** Common marketplaces offered as suggestions in the admin form. */
export const MARKETPLACE_SUGGESTIONS = [
  "Tokopedia",
  "Shopee",
  "TikTok Shop",
  "Lazada",
  "Blibli",
  "Bukalapak",
];

export function isHttpUrl(value: string | undefined): boolean {
  return /^https?:\/\/\S+$/i.test((value ?? "").trim());
}

/** Keeps only links with a name and a valid http(s) address; both are trimmed. */
export function toMarketplaceLinks(value: unknown): MarketplaceLink[] {
  const list = (value as Partial<MarketplaceLinksSetting> | undefined)?.links;
  if (!Array.isArray(list)) return [];
  return list.flatMap((l) => {
    const name = typeof l?.name === "string" ? l.name.trim() : "";
    const url = typeof l?.url === "string" ? l.url.trim() : "";
    const logo = typeof l?.logo === "string" ? l.logo.trim() : "";
    return name && isHttpUrl(url) ? [logo ? { name, url, logo } : { name, url }] : [];
  });
}

/** Logos in /public/marketplaces, matched on the name the admin typed. Others show text only. */
export function marketplaceLogo(name: string, uploaded?: string): string | null {
  if (uploaded?.trim()) return uploaded.trim();
  if (/tokopedia/i.test(name)) return "/marketplaces/tokopedia.png";
  if (/shopee/i.test(name)) return "/marketplaces/shopee.svg";
  return null;
}
