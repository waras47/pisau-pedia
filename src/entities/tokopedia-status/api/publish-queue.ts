import { apiFetch } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";

/**
 * Products the admin asked to list on Tokopedia/TikTok Shop. The list lives
 * in site_contents; n8n reads it every few minutes, creates each product
 * through the TikTok Shop API and reports progress in the status webhook
 * (`TokopediaStatus.publish`).
 */
export const TOKOPEDIA_PUBLISH_QUEUE_KEY = "tokopedia_publish_queue";

export interface TokopediaPublishRequest {
  product_id: string;
  slug: string;
  sku: string;
  name: string;
  requested_at: string;
}

interface QueueValue {
  items?: TokopediaPublishRequest[];
}

const MAX_ITEMS = 100;

export async function fetchTokopediaPublishQueue(): Promise<TokopediaPublishRequest[]> {
  try {
    const row = await apiFetch<{ value: QueueValue | null }>(`/site-contents/${TOKOPEDIA_PUBLISH_QUEUE_KEY}`);
    return Array.isArray(row?.value?.items) ? row.value.items : [];
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return [];
    throw err;
  }
}

/** Adds the product to the queue (re-requesting moves it to the end, e.g. to retry a failure). */
export async function requestTokopediaPublish(
  product: Omit<TokopediaPublishRequest, "requested_at">,
): Promise<TokopediaPublishRequest[]> {
  const sku = product.sku.trim().toUpperCase();
  const current = await fetchTokopediaPublishQueue();
  const items = [
    ...current.filter((it) => it.product_id !== product.product_id && it.sku.toUpperCase() !== sku),
    { ...product, sku, requested_at: new Date().toISOString() },
  ].slice(-MAX_ITEMS);
  await apiFetch("/admin/site-contents", {
    method: "PUT",
    body: JSON.stringify({ key: TOKOPEDIA_PUBLISH_QUEUE_KEY, value: { items } }),
  });
  return items;
}
