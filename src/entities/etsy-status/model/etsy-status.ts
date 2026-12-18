/**
 * Website → Etsy sync status. The sync runs in n8n every 15 minutes (stock and
 * USD price of Etsy listings whose SKU matches a website SKU). n8n also serves
 * this read-only summary: no tokens and no buyer data in it.
 */
export const ETSY_STATUS_URL =
  process.env.NEXT_PUBLIC_ETSY_STATUS_URL ??
  "https://darkslateblue-locust-194955.hostingersite.com/webhook/pisaupedia-etsy-status";

export interface EtsyListing {
  listing_id: string;
  title: string;
  /** active, inactive, sold_out, draft or expired. */
  state: string;
  /** Upper-cased; empty when the listing has no SKU (then it is not synced). */
  sku: string;
  quantity: number;
  price: number;
  currency: string;
  url: string;
  /** Listings with variations are skipped by the sync. */
  has_variations: boolean;
}

export interface EtsyStatus {
  connected: boolean;
  shop_name: string;
  shop_url: string;
  token_expires_at: string | null;
  /** Summary line written by the last sync run. */
  last_sync: string;
  last_sync_failed: boolean;
  /** Last daily IDR per USD rate the sync fetched (shown for reference). */
  kurs_terakhir: number | null;
  error: string;
  listings: EtsyListing[];
  generated_at: string;
}

export function normalizeEtsyStatus(raw: unknown): EtsyStatus {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<EtsyStatus>;
  return {
    connected: !!v.connected,
    shop_name: String(v.shop_name ?? ""),
    shop_url: String(v.shop_url ?? ""),
    token_expires_at: v.token_expires_at ?? null,
    last_sync: String(v.last_sync ?? ""),
    last_sync_failed: !!v.last_sync_failed,
    kurs_terakhir: typeof v.kurs_terakhir === "number" ? v.kurs_terakhir : null,
    error: String(v.error ?? ""),
    listings: Array.isArray(v.listings) ? v.listings : [],
    generated_at: String(v.generated_at ?? ""),
  };
}
