import { apiFetch } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";

/**
 * SKUs the admin marked "not sold on Etsy". Kept in site_contents so no
 * backend change is needed; the admin hides the "Kirim ke Etsy" button for
 * them and leaves them out of the "belum di Etsy" list.
 */
export const ETSY_EXCLUDED_KEY = "etsy_excluded";

interface ExcludedValue {
  skus?: string[];
}

export async function fetchEtsyExcluded(): Promise<string[]> {
  try {
    const row = await apiFetch<{ value: ExcludedValue | null }>(`/site-contents/${ETSY_EXCLUDED_KEY}`);
    return Array.isArray(row?.value?.skus) ? row.value.skus.map((s) => String(s).toUpperCase()) : [];
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return [];
    throw err;
  }
}

/** Marks (excluded = true) or unmarks a SKU; returns the saved list. */
export async function setEtsyExcluded(sku: string, excluded: boolean): Promise<string[]> {
  const key = sku.trim().toUpperCase();
  const current = await fetchEtsyExcluded();
  const skus = excluded
    ? [...new Set([...current, key])].sort()
    : current.filter((s) => s !== key);
  await apiFetch("/admin/site-contents", {
    method: "PUT",
    body: JSON.stringify({ key: ETSY_EXCLUDED_KEY, value: { skus } }),
  });
  return skus;
}
