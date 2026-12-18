"use client";

import { useCallback, useEffect, useState } from "react";

import {
  normalizeTokopediaStatus,
  TOKOPEDIA_STATUS_URL,
  type TokopediaStatus,
} from "../model/tokopedia-status";

/** Client-side read for the admin pages; `reload` fetches a fresh copy. */
export function useTokopediaStatus() {
  const [data, setData] = useState<TokopediaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(TOKOPEDIA_STATUS_URL, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData(normalizeTokopediaStatus(await res.json()));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat status Tokopedia");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
