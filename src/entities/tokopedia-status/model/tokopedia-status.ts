/**
 * Website ↔ Tokopedia/TikTok Shop connection status. The sync itself runs in
 * n8n (stock & price every 10 minutes, through the TikTok Shop API); n8n also
 * serves this read-only summary — no tokens or secrets in it.
 */
export const TOKOPEDIA_STATUS_URL =
  process.env.NEXT_PUBLIC_TOKOPEDIA_STATUS_URL ??
  "https://darkslateblue-locust-194955.hostingersite.com/webhook/pisaupedia-tokopedia-status";

export interface TokopediaListing {
  /** TikTok Shop product status, e.g. "ACTIVATE". */
  status: string;
  product_id: string;
  /** Selling price on Tokopedia, IDR. */
  price?: number;
  /** Stock across Tokopedia warehouses. */
  stock?: number;
}

/** Progress of a "Kirim ke Tokopedia" request, as reported by n8n. */
export type TokopediaPublishStage =
  | "proses" // being uploaded right now
  | "ditinjau" // created, TikTok/Tokopedia is reviewing it
  | "aktif" // approved and live
  | "gagal" // could not be created; `pesan` says why
  | "ditolak"; // TikTok rejected it in review

export interface TokopediaPublishState {
  status: TokopediaPublishStage;
  tiktok_id?: string;
  pesan?: string;
  /** ISO time of the last change. */
  waktu?: string;
  /** requested_at of the queue entry this state belongs to. */
  diminta?: string;
}

export interface TokopediaStatus {
  connected: boolean;
  shop_name: string;
  token_expires_at: string | null;
  refresh_expires_at: string | null;
  /** Summary line of the last sync run, e.g. "18/12 10:10 LIVE: web 42 produk, …". */
  last_sync: string;
  last_sync_failed: boolean;
  error: string;
  /** Active products in the shop (also ones without a website SKU). */
  active_total: number;
  truncated: boolean;
  /** Active listings keyed by seller SKU (upper case). */
  products: Record<string, TokopediaListing>;
  /** "Kirim ke Tokopedia" progress keyed by website SKU (upper case). */
  publish: Record<string, TokopediaPublishState>;
  generated_at: string;
}

export function normalizeTokopediaStatus(value: unknown): TokopediaStatus | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<TokopediaStatus>;
  return {
    connected: v.connected === true,
    shop_name: typeof v.shop_name === "string" ? v.shop_name : "",
    token_expires_at: typeof v.token_expires_at === "string" ? v.token_expires_at : null,
    refresh_expires_at:
      typeof v.refresh_expires_at === "string" ? v.refresh_expires_at : null,
    last_sync: typeof v.last_sync === "string" ? v.last_sync : "",
    last_sync_failed: v.last_sync_failed === true,
    error: typeof v.error === "string" ? v.error : "",
    active_total: Number(v.active_total) || 0,
    truncated: v.truncated === true,
    products: v.products && typeof v.products === "object" ? v.products : {},
    publish: v.publish && typeof v.publish === "object" ? v.publish : {},
    generated_at: typeof v.generated_at === "string" ? v.generated_at : "",
  };
}

/** Active listing on Tokopedia for this website SKU, if any. */
export function tokopediaListing(
  status: TokopediaStatus | null,
  sku: string | undefined,
): TokopediaListing | null {
  const key = (sku ?? "").trim().toUpperCase();
  if (!status || !key) return null;
  const hit = status.products[key];
  return hit && hit.status === "ACTIVATE" ? hit : null;
}
