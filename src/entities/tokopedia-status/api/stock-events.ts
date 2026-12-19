import { apiFetch } from "@/shared/api/client";

/** Outcome the backend recorded for one Tokopedia order line. */
export type TokopediaStockEventStatus =
  | "applied"
  | "partial"
  | "duplicate"
  | "unknown_sku"
  | "nothing_to_restore";

/** One Tokopedia order line the n8n sync applied to website stock. */
export interface TokopediaStockEvent {
  order_id: string;
  sku: string;
  action: "deduct" | "restore";
  status: TokopediaStockEventStatus;
  requested_qty: number;
  applied_qty: number;
  product_id: string | null;
  stock_after: number | null;
  created_at?: string;
}

/** Most recent first; admin-only (JWT). */
export function fetchTokopediaStockEvents(limit = 20) {
  return apiFetch<TokopediaStockEvent[]>(`/admin/tokopedia/stock-events?limit=${limit}`);
}
