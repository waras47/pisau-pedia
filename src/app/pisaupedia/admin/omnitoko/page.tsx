"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { apiFetch, apiFetchPaginated } from "@/shared/api/client";

import { tokenStorage } from "@/entities/session/model/token-storage";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface WebsiteProduct {
  name: string;
  sku: string;
  price: number;
  stock: number;
}

interface OmnitokoItem {
  id: number; // variant_id
  product: string;
  sku: string;
  price: number;
  on_hand: number;
}

interface Status {
  configured: boolean;
  ok?: boolean;
  org_name?: string;
  scopes?: string[];
  error?: string;
  key?: { source: "file" | "env"; hint: string } | null;
}

type RowState = "missing" | "stock" | "price" | "same";

interface Row {
  web: WebsiteProduct;
  omni?: OmnitokoItem;
  state: RowState;
}

const PROXY = "/pisaupedia/admin/omnitoko-api";
const LS_WAREHOUSE = "pp.omnitoko.warehouse";
const LS_REASON = "pp.omnitoko.reason";

const STATE_LABEL: Record<RowState, string> = {
  missing: "Belum ada di OmniToko",
  stock: "Stok beda",
  price: "Harga beda",
  same: "Sama",
};
const STATE_STYLE: Record<RowState, string> = {
  missing: "bg-red-50 text-red-600",
  stock: "bg-amber-50 text-amber-700",
  price: "bg-blue-50 text-blue-700",
  same: "bg-emerald-50 text-emerald-700",
};

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

async function proxy<T>(path: string, init?: RequestInit): Promise<T> {
  await apiFetch("/users/me").catch(() => null); // memperbarui access token bila sudah kedaluwarsa
  const res = await fetch(`${PROXY}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenStorage.getAccessToken() ?? ""}`,
    },
  });
  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok && res.status !== 207) throw new Error(json?.error ?? `Error ${res.status}`);
  return json as T;
}

async function loadWebsiteProducts(): Promise<WebsiteProduct[]> {
  const all: WebsiteProduct[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, meta } = await apiFetchPaginated<WebsiteProduct[]>(`/products?page=${page}&per_page=50`);
    all.push(...data);
    if (page >= meta.total_pages) break;
  }
  return all.filter((p) => p.sku);
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function OmnitokoPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [web, setWeb] = useState<WebsiteProduct[]>([]);
  const [omni, setOmni] = useState<OmnitokoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<RowState | "all">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [warehouse, setWarehouse] = useState("");
  const [reason, setReason] = useState("correction");
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState("");
  const [checking, setChecking] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyMsg, setKeyMsg] = useState("");

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      setStatus(await proxy<Status>("?action=status"));
    } catch (e) {
      setStatus({ configured: false, error: e instanceof Error ? e.message : "Gagal memeriksa" });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    setWarehouse(localStorage.getItem(LS_WAREHOUSE) ?? "");
    setReason(localStorage.getItem(LS_REASON) ?? "correction");
    void checkStatus();
  }, [checkStatus]);

  async function saveKey() {
    setKeyBusy(true);
    setKeyMsg("");
    try {
      await proxy("", { method: "PUT", body: JSON.stringify({ api_key: keyInput }) });
      setKeyInput("");
      setKeyMsg("Key tersimpan.");
      await checkStatus();
    } catch (e) {
      setKeyMsg(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setKeyBusy(false);
    }
  }

  async function removeKey() {
    if (!window.confirm("Hapus API key yang tersimpan di server?")) return;
    setKeyBusy(true);
    setKeyMsg("");
    try {
      await proxy("", { method: "DELETE" });
      setKeyMsg("Key dihapus.");
      await checkStatus();
    } catch (e) {
      setKeyMsg(e instanceof Error ? e.message : "Gagal menghapus");
    } finally {
      setKeyBusy(false);
    }
  }

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setResult("");
    try {
      const [products, inv] = await Promise.all([
        loadWebsiteProducts(),
        proxy<{ items: OmnitokoItem[] }>("?action=inventory"),
      ]);
      setWeb(products);
      setOmni(inv.items);
      setSelected(new Set());
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }, []);

  const rows: Row[] = useMemo(() => {
    const bySku = new Map(omni.map((o) => [o.sku, o]));
    return web.map((w) => {
      const o = bySku.get(w.sku);
      let state: RowState = "same";
      if (!o) state = "missing";
      else if (o.on_hand !== w.stock) state = "stock";
      else if (o.price !== w.price) state = "price";
      return { web: w, omni: o, state };
    });
  }, [web, omni]);

  const counts = useMemo(() => {
    const c: Record<RowState, number> = { missing: 0, stock: 0, price: 0, same: 0 };
    rows.forEach((r) => c[r.state]++);
    return c;
  }, [rows]);

  // Listing hasil tarik dari marketplace (SKU diawali TIKTOK-) tidak ada di website.
  const marketplaceOnly = useMemo(() => {
    const skus = new Set(web.map((w) => w.sku));
    return omni.filter((o) => !skus.has(o.sku)).length;
  }, [web, omni]);

  const visible = rows.filter((r) => filter === "all" || r.state === filter);
  const adjustable = rows.filter((r) => r.state === "stock" && r.omni);

  function toggle(sku: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(sku)) n.delete(sku);
      else n.add(sku);
      return n;
    });
  }

  async function apply() {
    const wh = Number(warehouse);
    if (!Number.isInteger(wh) || wh <= 0) {
      setResult("Isi ID gudang (warehouse) dulu.");
      return;
    }
    const picks = adjustable.filter((r) => selected.has(r.web.sku));
    if (picks.length === 0) return;
    if (
      !window.confirm(
        `Ubah stok ${picks.length} produk di OmniToko agar sama dengan website? Ini menulis ke akun OmniToko yang aktif.`,
      )
    ) {
      return;
    }
    localStorage.setItem(LS_WAREHOUSE, warehouse);
    localStorage.setItem(LS_REASON, reason);
    setApplying(true);
    setResult("");
    try {
      const res = await proxy<{ done: string[]; failed?: { sku: string; error: string } }>("", {
        method: "POST",
        body: JSON.stringify({
          warehouse_id: wh,
          reason_code: reason,
          adjustments: picks.map((r) => ({
            variant_id: r.omni!.id,
            current: r.omni!.on_hand,
            target: r.web.stock,
            sku: r.web.sku,
          })),
        }),
      });
      setResult(
        res.failed
          ? `${res.done.length} berhasil, berhenti di ${res.failed.sku}: ${res.failed.error}`
          : `${res.done.length} produk berhasil disesuaikan.`,
      );
      await refresh();
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Gagal menerapkan");
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-900">OmniToko</h1>
        <p className="text-sm text-gray-500">
          Bandingkan produk website dengan OmniToko, lalu samakan stoknya. API key disimpan di server, tidak di browser.
        </p>
      </div>

      {/* Koneksi */}
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-700">Koneksi API</h2>
          <button
            onClick={checkStatus}
            disabled={checking}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm disabled:opacity-40"
          >
            {checking ? "Memeriksa…" : "Cek ulang koneksi"}
          </button>
        </div>
        {!status && <p className="text-sm text-gray-400">Memeriksa…</p>}
        {status && !status.configured && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            API key belum diatur. Isi di bawah.{status.error ? ` (${status.error})` : ""}
          </p>
        )}
        {status?.configured && status.ok && (
          <p className="text-sm text-emerald-700">
            Terhubung ke <b>{status.org_name}</b>
            <span className="text-gray-400"> · izin: {status.scopes?.join(", ")}</span>
          </p>
        )}
        {status?.configured && !status.ok && (
          <p className="text-sm text-red-600">Gagal terhubung: {status.error}</p>
        )}

        <div className="mt-4 border-t border-gray-100 pt-3">
          <p className="text-xs text-gray-500">
            {status?.key
              ? `Key aktif: …${status.key.hint} (${status.key.source === "file" ? "disimpan dari panel ini" : "dari environment server"}).`
              : "Belum ada key."}{" "}
            Key diuji ke OmniToko sebelum disimpan, disimpan hanya di server, dan tidak pernah ditampilkan kembali.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="password"
              autoComplete="off"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="omtk_live_…"
              className="w-72 rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
            />
            <button
              onClick={saveKey}
              disabled={keyBusy || !keyInput.trim()}
              className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
            >
              {keyBusy ? "Menyimpan…" : status?.key ? "Ganti key" : "Simpan & hubungkan"}
            </button>
            {status?.key?.source === "file" && (
              <button
                onClick={removeKey}
                disabled={keyBusy}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 disabled:opacity-40"
              >
                Hapus key
              </button>
            )}
          </div>
          {keyMsg && <p className="mt-2 text-sm text-gray-700">{keyMsg}</p>}
        </div>
      </div>

      {/* Perbandingan */}
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-700">Perbandingan produk (berdasarkan SKU)</h2>
          <button
            onClick={refresh}
            disabled={loading || !status?.ok}
            className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
          >
            {loading ? "Memuat…" : loaded ? "Muat ulang" : "Bandingkan sekarang"}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {loaded && (
          <>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {(["all", "missing", "stock", "price", "same"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setFilter(k)}
                  className={`rounded-full border px-3 py-1 ${filter === k ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 text-gray-600"}`}
                >
                  {k === "all" ? `Semua (${rows.length})` : `${STATE_LABEL[k]} (${counts[k]})`}
                </button>
              ))}
            </div>
            {marketplaceOnly > 0 && (
              <p className="mt-2 text-xs text-gray-500">
                {marketplaceOnly} item di OmniToko tidak punya SKU yang sama dengan produk website (umumnya listing
                hasil tarik dari marketplace). Tidak ditampilkan dan tidak diubah.
              </p>
            )}

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-gray-400">
                  <tr>
                    <th className="w-8 py-2" />
                    <th className="py-2">Produk</th>
                    <th className="py-2">SKU</th>
                    <th className="py-2 text-right">Harga web</th>
                    <th className="py-2 text-right">Harga OmniToko</th>
                    <th className="py-2 text-right">Stok web</th>
                    <th className="py-2 text-right">Stok OmniToko</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.web.sku} className="border-t border-gray-100">
                      <td className="py-2">
                        {r.state === "stock" && (
                          <input
                            type="checkbox"
                            checked={selected.has(r.web.sku)}
                            onChange={() => toggle(r.web.sku)}
                          />
                        )}
                      </td>
                      <td className="max-w-[260px] truncate py-2">{r.web.name}</td>
                      <td className="py-2 font-mono text-xs">{r.web.sku}</td>
                      <td className="py-2 text-right">{rupiah(r.web.price)}</td>
                      <td className="py-2 text-right">{r.omni ? rupiah(r.omni.price) : "—"}</td>
                      <td className="py-2 text-right">{r.web.stock}</td>
                      <td className="py-2 text-right">{r.omni ? r.omni.on_hand : "—"}</td>
                      <td className="py-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${STATE_STYLE[r.state]}`}>
                          {STATE_LABEL[r.state]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Sinkron stok */}
      {loaded && adjustable.length > 0 && (
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700">Samakan stok OmniToko dengan website</h2>
          <p className="mt-1 text-xs text-gray-500">
            Centang produk berstatus &quot;Stok beda&quot; di tabel. Stok OmniToko akan dikoreksi ke angka website.
            Stok yang sedang dipesan (reserved) di OmniToko tidak ikut dihitung.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-xs text-gray-600">
              ID gudang (warehouse)
              <input
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                inputMode="numeric"
                className="mt-1 block w-40 rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="text-xs text-gray-600">
              Kode alasan
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 block w-40 rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              onClick={() => setSelected(new Set(adjustable.map((r) => r.web.sku)))}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm"
            >
              Pilih semua ({adjustable.length})
            </button>
            <button
              onClick={apply}
              disabled={applying || selected.size === 0}
              className="rounded-lg bg-red-700 px-3 py-1.5 text-sm text-white disabled:opacity-40"
            >
              {applying ? "Menerapkan…" : `Terapkan (${selected.size})`}
            </button>
          </div>
          {result && <p className="mt-3 text-sm text-gray-700">{result}</p>}
        </div>
      )}
    </div>
  );
}
