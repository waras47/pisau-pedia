"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { apiFetchPaginated } from "@/shared/api/client";

import {
  formulaLabel,
  type MarketplacePriceSettings,
  tokopediaPrice,
  useMarketplacePriceSettings,
} from "@/entities/marketplace-pricing";
import {
  fetchTokopediaStockEvents,
  tokopediaListing,
  type TokopediaStockEvent,
  useTokopediaStatus,
} from "@/entities/tokopedia-status";

interface WebsiteProduct {
  id: string;
  name: string;
  slug: string;
  sku?: string;
  price: number;
  stock: number;
}

const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      })
    : "—";
const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

async function loadWebsiteProducts(): Promise<WebsiteProduct[]> {
  const all: WebsiteProduct[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, meta } = await apiFetchPaginated<WebsiteProduct[]>(
      `/products?page=${page}&per_page=50`,
    );
    all.push(...data);
    if (page >= meta.total_pages) break;
  }
  return all;
}

export default function TokopediaIntegrationPage() {
  const { data: status, loading, error, reload } = useTokopediaStatus();
  const { settings: priceSettings } = useMarketplacePriceSettings();
  const priceRule = formulaLabel(priceSettings.tokopedia_mode, priceSettings.tokopedia_faktor);
  const [products, setProducts] = useState<WebsiteProduct[]>([]);
  const [productsError, setProductsError] = useState("");
  const [filter, setFilter] = useState<"all" | "both" | "web">("all");
  const [events, setEvents] = useState<TokopediaStockEvent[] | null>(null);
  const [eventsError, setEventsError] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await loadWebsiteProducts());
      setProductsError("");
    } catch {
      setProductsError("Gagal memuat produk website");
    }
  }, []);

  const loadEvents = useCallback(async () => {
    try {
      setEvents(await fetchTokopediaStockEvents(20));
      setEventsError("");
    } catch {
      setEventsError("Gagal memuat riwayat pesanan Tokopedia");
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    void loadEvents();
  }, [loadProducts, loadEvents]);

  const rows = useMemo(
    () => products.map((p) => ({ p, listing: tokopediaListing(status, p.sku) })),
    [products, status],
  );
  const both = rows.filter((r) => r.listing).length;
  const nameBySku = useMemo(
    () =>
      new Map(products.filter((p) => p.sku).map((p) => [p.sku!.toUpperCase(), p.name])),
    [products],
  );
  const shown = rows.filter((r) =>
    filter === "all" ? true : filter === "both" ? !!r.listing : !r.listing,
  );

  const tokenExpiresSoon =
    !!status?.token_expires_at &&
    new Date(status.token_expires_at).getTime() - Date.now() < 2 * 86_400_000;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800">Integrasi Tokopedia</h1>
          <p className="text-sm text-gray-400">
            Tokopedia & TikTok Shop, lewat TikTok Shop API
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void reload();
            void loadProducts();
            void loadEvents();
          }}
          className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:border-emerald-400 hover:text-emerald-600"
        >
          Muat ulang
        </button>
      </div>

      {/* Connection */}
      <div className="rounded-xl bg-white p-5 shadow-sm">
        {loading && !status ? (
          <p className="text-sm text-gray-400">Memeriksa koneksi…</p>
        ) : error && !status ? (
          <p className="text-sm text-red-500">
            Tidak bisa menghubungi server sinkronisasi (n8n): {error}
          </p>
        ) : status ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marketplaces/tokopedia.png" alt="" className="h-10 w-10" />
              <div className="flex-1">
                <p className="font-semibold text-gray-800">
                  {status.shop_name || "Toko Tokopedia"}
                </p>
                {status.connected ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Terhubung
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-500">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Tidak terhubung
                    {status.error ? ` — ${status.error}` : ""}
                  </span>
                )}
              </div>
            </div>

            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Info
                label="Produk di kedua platform"
                value={`${both} dari ${products.length || "…"} produk website`}
              />
              <Info
                label="Produk aktif di Tokopedia"
                value={String(status.active_total)}
              />
              <Info
                label="Token akses berlaku s/d"
                value={fmtDate(status.token_expires_at)}
                hint={tokenExpiresSoon ? "Diperpanjang otomatis tiap 6 jam" : undefined}
              />
              <Info label="Data diambil" value={fmtDate(status.generated_at)} />
            </dl>

            <div
              className={`rounded-lg px-4 py-3 text-sm ${status.last_sync_failed ? "bg-red-50 text-red-600" : "bg-gray-50 text-gray-600"}`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Sinkron terakhir
              </p>
              <p className="mt-1">{status.last_sync || "Belum ada catatan sinkron."}</p>
            </div>

            <p className="text-xs text-gray-400">
              Berjalan otomatis di n8n tiap 10 menit, dua arah: pesanan Tokopedia
              mengurangi stok website (pesanan batal mengembalikannya), lalu stok
              Tokopedia disamakan dengan stok website dan harga Tokopedia = {priceRule}{" "}
              (<Link href="/pisaupedia/admin/pengaturan-harga" className="text-emerald-600 hover:underline">ubah</Link>). Produk dicocokkan lewat SKU, jadi pastikan SKU di website sama dengan
              SKU penjual di Tokopedia/TikTok Shop Seller Center. Produk yang belum aktif
              di website tidak diubah di Tokopedia.
            </p>
          </div>
        ) : null}
      </div>

      {/* Tokopedia orders → website stock */}
      <div className="rounded-xl bg-white shadow-sm">
        <div className="border-b border-gray-50 p-4">
          <h2 className="font-semibold text-gray-800">
            Pesanan Tokopedia → stok website
          </h2>
          <p className="text-xs text-gray-400">
            {events?.[0]?.created_at
              ? `Pesanan terakhir diproses: ${fmtDate(events[0].created_at)}`
              : "20 catatan terakhir. Tiap pesanan hanya dihitung sekali."}
          </p>
        </div>
        {eventsError ? <p className="p-4 text-sm text-red-500">{eventsError}</p> : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-gray-400">
              <tr>
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Pesanan</th>
                <th className="px-4 py-3 font-medium">Produk</th>
                <th className="px-4 py-3 font-medium">Stok web</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {(events ?? []).map((e) => (
                <tr
                  key={`${e.order_id}-${e.sku}-${e.action}`}
                  className="border-t border-gray-50"
                >
                  <td className="whitespace-nowrap px-4 py-2.5 text-gray-500">
                    {fmtDate(e.created_at ?? null)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-gray-500">
                    {e.order_id}
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="text-gray-700">{nameBySku.get(e.sku) ?? e.sku}</p>
                    {nameBySku.has(e.sku) ? (
                      <p className="font-mono text-[11px] text-gray-400">{e.sku}</p>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-gray-600">
                    {e.applied_qty > 0 ? (
                      <>
                        <span
                          className={
                            e.action === "deduct" ? "text-red-500" : "text-emerald-600"
                          }
                        >
                          {e.action === "deduct" ? "−" : "+"}
                          {e.applied_qty}
                        </span>
                        {e.stock_after != null ? (
                          <span className="text-gray-400"> → sisa {e.stock_after}</span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <StockEventBadge event={e} />
                  </td>
                </tr>
              ))}
              {events && events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    Belum ada pesanan Tokopedia yang diproses sejak sinkron dua arah
                    aktif.
                  </td>
                </tr>
              ) : null}
              {!events && !eventsError ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    Memuat…
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/* Products */}
      <div className="rounded-xl bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-50 p-4">
          {(
            [
              ["all", `Semua (${rows.length})`],
              ["both", `Website + Tokopedia (${both})`],
              ["web", `Hanya website (${rows.length - both})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                filter === key
                  ? "bg-emerald-500 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {productsError ? (
          <p className="p-4 text-sm text-red-500">{productsError}</p>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-gray-400">
              <tr>
                <th className="px-4 py-3 font-medium">Produk</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Stok web</th>
                <th className="px-4 py-3 font-medium">Harga web</th>
                <th className="px-4 py-3 font-medium">Harga Tokopedia</th>
                <th className="px-4 py-3 font-medium">Selisih</th>
                <th className="px-4 py-3 font-medium">Channel</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ p, listing }) => (
                <tr key={p.id} className="border-t border-gray-50">
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/products/${p.slug}`}
                      target="_blank"
                      className="font-medium text-gray-700 hover:text-emerald-600"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-gray-500">
                    {p.sku || "—"}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-gray-600">{p.stock}</td>
                  <td className="px-4 py-2.5 tabular-nums text-gray-600">
                    {rupiah(p.price)}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-gray-600">
                    {listing?.price ? (
                      rupiah(listing.price)
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    <PriceGap web={p.price} tokopedia={listing?.price} settings={priceSettings} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                        Website
                      </span>
                      {listing ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          Tokopedia ✓
                        </span>
                      ) : (
                        <span className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] text-gray-400">
                          {p.sku ? "Belum di Tokopedia" : "Tanpa SKU"}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                    {products.length
                      ? "Tidak ada produk di filter ini."
                      : "Memuat produk…"}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="font-medium text-gray-700">{value}</dd>
      {hint ? <dd className="text-[11px] text-gray-400">{hint}</dd> : null}
    </div>
  );
}

const STOCK_EVENT_LABEL: Record<TokopediaStockEvent["status"], [string, string]> = {
  applied: ["", "bg-emerald-50 text-emerald-700"],
  partial: ["Stok web kurang", "bg-amber-50 text-amber-700"],
  duplicate: ["Sudah tercatat", "bg-gray-50 text-gray-500"],
  unknown_sku: ["SKU tidak ada di website", "bg-red-50 text-red-600"],
  nothing_to_restore: ["Tidak ada yang dikembalikan", "bg-gray-50 text-gray-500"],
};

function StockEventBadge({ event }: { event: TokopediaStockEvent }) {
  const [label, cls] = STOCK_EVENT_LABEL[event.status] ?? [
    event.status,
    "bg-gray-50 text-gray-500",
  ];
  const text =
    event.status === "applied"
      ? event.action === "deduct"
        ? "Terjual"
        : "Batal, stok dikembalikan"
      : label;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {text}
    </span>
  );
}

/** Tokopedia price minus website price; amber when it no longer matches the price rule. */
function PriceGap({
  web,
  tokopedia,
  settings,
}: {
  web: number;
  tokopedia?: number;
  settings: MarketplacePriceSettings;
}) {
  if (!tokopedia || !web) return <span className="text-gray-300">—</span>;
  const gap = tokopedia - web;
  const pct = (gap / web) * 100;
  const expected = tokopediaPrice(web, settings);
  const rule = formulaLabel(settings.tokopedia_mode, settings.tokopedia_faktor);
  const onRule = Math.abs(tokopedia - expected) < 1;
  const sign = gap > 0 ? "+" : gap < 0 ? "−" : "";
  return (
    <span
      className={onRule ? "text-gray-600" : "font-medium text-amber-600"}
      title={
        onRule
          ? `Sesuai aturan: ${rule}`
          : `Tidak sesuai aturan ${rule} (seharusnya ${rupiah(expected)}); disesuaikan pada sinkron berikutnya`
      }
    >
      {sign}
      {rupiah(Math.abs(gap))}
      <span className="ml-1 text-xs text-gray-400">
        ({sign}
        {Math.abs(pct).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)
      </span>
    </span>
  );
}
