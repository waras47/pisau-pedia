import { apiFetch } from "@/shared/api/client";

import type {
  CreateOfflineSaleInput,
  OfflineSale,
  OfflineSaleDay,
  PosProduct,
} from "../model/offline-sale";

export function fetchPosProducts() {
  return apiFetch<PosProduct[]>("/admin/pos/products");
}

export function fetchOfflineSales(date?: string) {
  return apiFetch<OfflineSaleDay>(
    `/admin/pos/sales${date ? `?date=${encodeURIComponent(date)}` : ""}`,
  );
}

export function createOfflineSale(input: CreateOfflineSaleInput) {
  return apiFetch<OfflineSale>("/admin/pos/sales", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function voidOfflineSale(id: string, reason: string) {
  return apiFetch<OfflineSale>(`/admin/pos/sales/${id}/void`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
