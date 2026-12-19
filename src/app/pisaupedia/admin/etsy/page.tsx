"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { apiFetchPaginated } from "@/shared/api/client";

import { etsyEditUrl, type EtsyListing, fetchEtsyExcluded, useEtsyStatus } from "@/entities/etsy-status";
import { etsyPrice, formulaLabel, useMarketplacePriceSettings } from "@/entities/marketplace-pricing";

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
const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`;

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

/** Words of a product name, e.g. "Deba Knife 165mm" → ["deba", "knife", "165mm"]. */
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 || /\d/.test(w)),
  );

/**
 * Website product that is very likely the same item as an Etsy listing without SKU.
 * Strict on purpose: a wrong SKU would sync the wrong stock and price, so every size
 * in the title (e.g. "165mm") must also be in the website name.
 */
function guessProduct(title: string, products: WebsiteProduct[]): WebsiteProduct | null {
  const t = words(title);
  if (!t.size) return null;
  const sizes = [...t].filter((x) => /\d/.test(x));
  let best: WebsiteProduct | null = null;
  let bestScore = 0;
  for (const p of products) {
    if (!p.sku) continue;
    const w = words(p.name);
    if (!sizes.length || !sizes.every((x) => w.has(x))) continue;
    let shared = 0;
    for (const x of t) if (w.has(x)) shared++;
    const score = shared / Math.max(t.size, w.size);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= 0.6 ? best : null;
}

const STATE_LABEL: Record<string, [string, string]> = {
  active: ["Aktif", "bg-emerald-50 text-emerald-700"],
  inactive: ["Nonaktif", "bg-gray-100 text-gray-500"],
  sold_out: ["Habis", "bg-amber-50 text-amber-700"],
  draft: ["Draf", "bg-gray-100 text-gray-500"],
  expired: ["Kedaluwarsa", "bg-red-50 text-red-600"],
};

type Filter = "all" | "synced" | "nosku" | "web";

export default function EtsyIntegrationPage() {
  const { data: status, loading, error, reload } = useEtsyStatus();
  const { settings } = useMarketplacePriceSettings();
  const [products, setProducts] = useState<WebsiteProduct[]>([]);
  const [productsError, setProductsError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [copied, setCopied] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await loadWebsiteProducts());
      setProductsError("");
    } catch {
      setProductsError("Gagal memuat produk website");
    }
  }, []);

  useEffect(() => {
    void loadProducts();
    fetchEtsyExcluded().then(setExcluded).catch(() => setExcluded([]));
  }, [loadProducts]);

  const kurs =
    settings.etsy_kurs_mode === "otomatis"
      ? (status?.kurs_terakhir ?? settings.etsy_kurs_manual)
      : settings.etsy_kurs_manual;

  const bySku = useMemo(
    () => new Map(products.filter((p) => p.sku).map((p) => [p.sku!.toUpperCase(), p])),
    [products],
  );
  const listings = useMemo(() => status?.listings ?? [], [status]);
  const rows = useMemo(
    () =>
      listings.map((l) => {
        const web = l.sku ? (bySku.get(l.sku) ?? null) : null;
        const guess = !l.sku ? guessProduct(l.title, products) : null;
        return { l, web, guess, target: web ? etsyPrice(web.price, settings, kurs) : null };
      }),
    [listings, bySku, products, settings, kurs],
  );
  const etsySkus = useMemo(() => new Set(listings.map((l) => l.sku).filter(Boolean)), [listings]);
  const excludedSet = new Set(excluded);
  const notOnEtsy = products.filter((p) => p.sku && !etsySkus.has(p.sku.toUpperCase()));
  // Products marked "Tidak dijual di Etsy" on the Produk page are left out.
  const webOnly = notOnEtsy.filter((p) => !excludedSet.has(p.sku!.toUpperCase()));
  const excludedCount = notOnEtsy.length - webOnly.length;
  const synced = rows.filter((r) => r.web && !r.l.has_variations);
  const noSku = rows.filter((r) => !r.l.sku);

  const publishRows = useMemo(
    () =>
      Object.entries(status?.publish ?? {}).sort((a, b) =>
        (b[1].waktu || "").localeCompare(a[1].waktu || ""),
      ),
    [status],
  );

  const shown =
    filter === "synced" ? synced : filter === "nosku" ? noSku : filter === "all" ? rows : [];

  async function copySku(sku: string) {
    try {
      await navigator.clipboard.writeText(sku);
      setCopied(sku);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* clipboard blocked: the SKU is visible anyway */
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800">Integrasi Etsy</h1>
          <p className="text-sm text-gray-400">Toko Etsy (USD), lewat Etsy Open API</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void reload();
            void loadProducts();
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
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500 text-lg font-bold text-white">
                E
              </span>
              <div className="flex-1">
                {status.shop_url ? (
                  <a
                    href={status.shop_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-gray-800 hover:text-emerald-600"
                  >
                    {status.shop_name}
                  </a>
                ) : (
                  <p className="font-semibold text-gray-800">Toko Etsy</p>
                )}
                {status.connected ? (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Terhubung
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-sm font-medium text-red-500">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> Tidak terhubung
                    {status.error ? ` — ${status.error}` : ""}
                  </span>
                )}
              </div>
            </div>

            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Info
                label="Listing tersinkron"
                value={`${synced.length} dari ${listings.length} listing Etsy`}
                hint={noSku.length ? `${noSku.length} listing belum ber-SKU` : undefined}
              />
              <Info
                label="Rumus harga"
                value={`${formulaLabel(settings.etsy_mode, settings.etsy_faktor)} ÷ ${Math.round(kurs).toLocaleString("id-ID")}`}
                hint={
                  settings.etsy_kurs_mode === "otomatis"
                    ? "Kurs otomatis (harian)"
                    : status.kurs_terakhir
                      ? `Kurs tetap; kurs pasar terakhir Rp${Math.round(status.kurs_terakhir).toLocaleString("id-ID")}`
                      : "Kurs tetap"
                }
              />
              <Info
                label="Token akses berlaku s/d"
                value={fmtDate(status.token_expires_at)}
                hint="Diperpanjang otomatis tiap sinkron"
              />
              <Info label="Data diambil" value={fmtDate(status.generated_at || null)} />
            </dl>

            <div
              className={`rounded-lg px-4 py-3 text-sm ${status.last_sync_failed ? "bg-red-50 text-red-600" : "bg-gray-50 text-gray-600"}`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Sinkron terakhir
              </p>
              <p className="mt-1 break-words">{status.last_sync || "Belum ada catatan sinkron."}</p>
            </div>

            <p className="text-xs text-gray-400">
              Berjalan otomatis di n8n tiap 15 menit: stok listing Etsy mengikuti stok website
              (stok habis → listing dinonaktifkan) dan harga Etsy dihitung dari harga website (
              <Link
                href="/pisaupedia/admin/pengaturan-harga"
                className="text-emerald-600 hover:underline"
              >
                ubah rumus
              </Link>
              ). Listing dicocokkan lewat SKU, jadi isi SKU di Etsy sama persis dengan SKU website.
              Listing tanpa SKU atau yang punya variasi tidak diubah. Pesanan Etsy baru dikirim ke
              grup Telegram.
            </p>
          </div>
        ) : null}
      </div>

      {/* Listings without SKU */}
      {noSku.length ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="font-semibold text-amber-800">
            {noSku.length} listing Etsy belum punya SKU
          </h2>
          <p className="mt-1 text-sm text-amber-700">
            Stok dan harganya belum ikut sinkron. Buka listing di Etsy, isi kolom SKU dengan SKU
            produk website, lalu simpan. Perubahan terbaca pada sinkron berikutnya.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {noSku.map(({ l, guess }) => (
              <li
                key={l.listing_id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white px-4 py-2.5 text-sm"
              >
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-gray-700 hover:text-emerald-600"
                >
                  {l.title}
                </a>
                <span className="text-gray-400">{usd(l.price)}</span>
                {guess ? (
                  <span className="text-gray-500">
                    Kemungkinan: {guess.name} →{" "}
                    <button
                      type="button"
                      onClick={() => void copySku(guess.sku!)}
                      className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700 hover:bg-emerald-50 hover:text-emerald-700"
                      title="Salin SKU"
                    >
                      {copied === guess.sku ? "Tersalin ✓" : guess.sku}
                    </button>
                  </span>
                ) : (
                  <span className="text-gray-400">
                    Belum ada produk yang sama di website: tambahkan dulu di website, atau biarkan
                    tanpa SKU (tidak disinkron)
                  </span>
                )}
                <a
                  href={`https://www.etsy.com/your/shops/me/listing-editor/edit/${l.listing_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto text-xs font-medium text-emerald-600 hover:underline"
                >
                  Edit di Etsy ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Kirim ke Etsy requests */}
      {publishRows.length ? (
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-800">Kiriman dari website</h2>
          <p className="mt-1 text-xs text-gray-400">
            Produk yang dikirim lewat tombol &quot;Kirim ke Etsy&quot; dibuat sebagai draf (handmade,
            pengiriman DHL, deskripsi Inggris). Periksa draf lalu tayangkan di Etsy.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {publishRows.map(([sku, st]) => (
              <li
                key={sku}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-gray-50 px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-gray-700">{bySku.get(sku)?.name ?? sku}</span>
                <span className="font-mono text-xs text-gray-400">{sku}</span>
                <PublishBadge status={st.status} />
                {st.pesan ? <span className="text-xs text-gray-500">{st.pesan}</span> : null}
                <span className="text-xs text-gray-400">{fmtDate(st.waktu || null)}</span>
                {st.listing_id && st.status !== "dihapus" ? (
                  <a
                    href={etsyEditUrl(st.listing_id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-xs font-medium text-emerald-600 hover:underline"
                  >
                    Buka di Etsy ↗
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Listings */}
      <div className="rounded-xl bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-50 p-4">
          {(
            [
              ["all", `Semua listing (${rows.length})`],
              ["synced", `Tersinkron (${synced.length})`],
              ["nosku", `Tanpa SKU (${noSku.length})`],
              ["web", `Produk website belum di Etsy (${webOnly.length})`],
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
        {productsError ? <p className="p-4 text-sm text-red-500">{productsError}</p> : null}

        {filter === "web" ? (
          <WebOnlyTable
            products={webOnly}
            price={(p) => etsyPrice(p.price, settings, kurs)}
            excludedCount={excludedCount}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-gray-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Listing Etsy</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Stok Etsy / web</th>
                  <th className="px-4 py-3 font-medium">Harga Etsy</th>
                  <th className="px-4 py-3 font-medium">Harga web → Etsy</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(({ l, web, target }) => (
                  <tr key={l.listing_id} className="border-t border-gray-50">
                    <td className="px-4 py-2.5">
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-gray-700 hover:text-emerald-600"
                      >
                        {l.title}
                      </a>
                      {l.has_variations ? (
                        <p className="text-[11px] text-amber-600">Punya variasi, tidak disinkron</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5">
                      <StateBadge state={l.state} />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-gray-500">
                      {l.sku ? (
                        web ? (
                          l.sku
                        ) : (
                          <span className="text-red-500" title="SKU ini tidak ada di website">
                            {l.sku} ✕
                          </span>
                        )
                      ) : (
                        <span className="font-sans text-amber-600">Belum ada</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-gray-600">
                      {l.quantity}
                      <span className="text-gray-400"> / {web ? web.stock : "—"}</span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-gray-600">{usd(l.price)}</td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {web && target != null ? (
                        <span
                          className={
                            Math.abs(target - l.price) < 0.01
                              ? "text-gray-600"
                              : "font-medium text-amber-600"
                          }
                          title={
                            Math.abs(target - l.price) < 0.01
                              ? "Sesuai rumus"
                              : "Disesuaikan pada sinkron berikutnya"
                          }
                        >
                          {rupiah(web.price)} → {usd(target)}
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                      {loading ? "Memuat listing…" : "Tidak ada listing di filter ini."}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function WebOnlyTable({
  products,
  price,
  excludedCount,
}: {
  products: WebsiteProduct[];
  price: (p: WebsiteProduct) => number;
  excludedCount: number;
}) {
  return (
    <div className="overflow-x-auto">
      <p className="px-4 pt-3 text-xs text-gray-400">
        Produk website ber-SKU yang belum punya listing Etsy. Kirim dari halaman{" "}
        <Link href="/pisaupedia/admin/products" className="text-emerald-600 hover:underline">
          Produk
        </Link>{" "}
        (tombol &quot;Kirim ke Etsy&quot;) untuk membuat draf listing otomatis; harga Etsy di bawah adalah
        hasil rumus saat ini.
        {excludedCount
          ? ` ${excludedCount} produk lain ditandai "Tidak dijual di Etsy" dan tidak ditampilkan.`
          : ""}
      </p>
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wider text-gray-400">
          <tr>
            <th className="px-4 py-3 font-medium">Produk</th>
            <th className="px-4 py-3 font-medium">SKU</th>
            <th className="px-4 py-3 font-medium">Stok web</th>
            <th className="px-4 py-3 font-medium">Harga web</th>
            <th className="px-4 py-3 font-medium">Harga Etsy</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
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
              <td className="px-4 py-2.5 font-mono text-xs text-gray-500">{p.sku}</td>
              <td className="px-4 py-2.5 tabular-nums text-gray-600">{p.stock}</td>
              <td className="px-4 py-2.5 tabular-nums text-gray-600">{rupiah(p.price)}</td>
              <td className="px-4 py-2.5 tabular-nums text-gray-600">{usd(price(p))}</td>
            </tr>
          ))}
          {products.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                Semua produk website ber-SKU sudah ada di Etsy.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

const PUBLISH_LABEL: Record<string, [string, string]> = {
  proses: ["Sedang dikirim", "bg-amber-50 text-amber-700"],
  draf: ["Draf di Etsy", "bg-blue-50 text-blue-700"],
  aktif: ["Tayang", "bg-emerald-50 text-emerald-700"],
  nonaktif: ["Nonaktif di Etsy", "bg-gray-100 text-gray-500"],
  dihapus: ["Draf dihapus", "bg-gray-100 text-gray-500"],
  gagal: ["Gagal", "bg-red-50 text-red-600"],
};

function PublishBadge({ status }: { status: string }) {
  const [label, cls] = PUBLISH_LABEL[status] ?? [status, "bg-gray-100 text-gray-500"];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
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

function StateBadge({ state }: { state: EtsyListing["state"] }) {
  const [label, cls] = STATE_LABEL[state] ?? [state, "bg-gray-100 text-gray-500"];
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {label}
    </span>
  );
}
