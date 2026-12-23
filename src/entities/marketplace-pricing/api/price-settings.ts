"use client";

import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";

import {
  MARKETPLACE_PRICE_SETTINGS_KEY,
  type MarketplacePriceSettings,
  normalizePriceSettings,
} from "../model/price-settings";

/** null when the panel has never been saved (n8n then keeps its own values). */
export async function fetchMarketplacePriceSettings(): Promise<MarketplacePriceSettings | null> {
  try {
    const row = await apiFetch<{ value: unknown }>(`/site-contents/${MARKETPLACE_PRICE_SETTINGS_KEY}`);
    return row?.value ? normalizePriceSettings(row.value) : null;
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) return null;
    throw err;
  }
}

export async function saveMarketplacePriceSettings(
  settings: MarketplacePriceSettings,
  updatedBy?: string,
): Promise<MarketplacePriceSettings> {
  const value: MarketplacePriceSettings = {
    ...normalizePriceSettings(settings),
    updated_at: new Date().toISOString(),
    ...(updatedBy ? { updated_by: updatedBy } : {}),
  };
  await apiFetch("/admin/site-contents", {
    method: "PUT",
    body: JSON.stringify({ key: MARKETPLACE_PRICE_SETTINGS_KEY, value }),
  });
  return value;
}

/** Saved settings, or the defaults when the panel was never saved (`saved` = false). */
export function useMarketplacePriceSettings() {
  const [settings, setSettings] = useState<MarketplacePriceSettings>(() => normalizePriceSettings(null));
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const s = await fetchMarketplacePriceSettings();
      setSettings(s ?? normalizePriceSettings(null));
      setSaved(!!s);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat pengaturan harga");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { settings, setSettings, saved, setSaved, loading, error, reload };
}
