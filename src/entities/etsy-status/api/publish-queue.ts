import { apiFetch } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";

/**
 * Products the admin asked to list on Etsy. The list lives in site_contents;
 * n8n reads it every 5 minutes, creates each product as a DRAFT Etsy listing
 * (handmade, DHL shipping profile, English description) and reports progress
 * in the status webhook (`EtsyStatus.publish`).
 */
export const ETSY_PUBLISH_QUEUE_KEY = "etsy_publish_queue";

export interface EtsyPublishRequest {
  product_id: string;
  slug: string;
  sku: string;
  name: string;
  requested_at: string;
}

interface QueueValue {
  items?: EtsyPublishRequest[];
}

const MAX_ITEMS = 100;

export async function fetchEtsyPublishQueue(): Promise<EtsyPublishRequest[]> {
  try {
    const row = await apiFetch<{ value: QueueValue | null }>(`/site-contents/${ETSY_PUBLISH_QUEUE_KEY}`);
    return Array.isArray(row?.value?.items) ? row.value.items : [];
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return [];
    throw err;
  }
}

/** Adds the product to the queue (re-requesting moves it to the end, e.g. to retry a failure). */
export async function requestEtsyPublish(
  product: Omit<EtsyPublishRequest, "requested_at">,
): Promise<EtsyPublishRequest[]> {
  const sku = product.sku.trim().toUpperCase();
  const current = await fetchEtsyPublishQueue();
  const items = [
    ...current.filter((it) => it.product_id !== product.product_id && it.sku.toUpperCase() !== sku),
    { ...product, sku, requested_at: new Date().toISOString() },
  ].slice(-MAX_ITEMS);
  await apiFetch("/admin/site-contents", {
    method: "PUT",
    body: JSON.stringify({ key: ETSY_PUBLISH_QUEUE_KEY, value: { items } }),
  });
  return items;
}
