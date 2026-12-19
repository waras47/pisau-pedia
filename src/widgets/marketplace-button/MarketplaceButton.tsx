import { env } from "@/shared/config/env";

import {
  MARKETPLACE_LINKS_KEY,
  type MarketplaceLink,
  toMarketplaceLinks,
} from "./marketplace-links";
import { MarketplaceLinks } from "./MarketplaceLinks";

export async function getMarketplaceLinks(): Promise<MarketplaceLink[]> {
  try {
    const res = await fetch(`${env.apiBaseUrl}/site-contents/${MARKETPLACE_LINKS_KEY}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return toMarketplaceLinks(json?.data?.value);
  } catch {
    return [];
  }
}

/** Marketplace shortcut next to the WhatsApp button; hidden until the admin adds a link. */
export async function MarketplaceButton() {
  const links = await getMarketplaceLinks();
  if (links.length === 0) return null;
  return <MarketplaceLinks links={links} />;
}
