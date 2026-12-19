"use client";

import { useCallback, useEffect, useState } from "react";

import { ETSY_STATUS_URL, type EtsyStatus, normalizeEtsyStatus } from "../model/etsy-status";

/** Client-side read for the admin pages; `reload` fetches a fresh copy. */
export function useEtsyStatus() {
  const [data, setData] = useState<EtsyStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(ETSY_STATUS_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData(normalizeEtsyStatus(await res.json()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat status Etsy");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
