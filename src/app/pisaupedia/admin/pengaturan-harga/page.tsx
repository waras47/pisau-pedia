"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { apiFetchPaginated } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";

import {
  etsyPrice,
  FAKTOR_RANGE,
  formulaLabel,
  KURS_RANGE,
  type KursMode,
  type MarketplacePriceSettings,
  type PriceMode,
  saveMarketplacePriceSettings,
  tokopediaPrice,
  useMarketplacePriceSettings,
} from "@/entities/marketplace-pricing";
import { tokopediaListing, useTokopediaStatus } from "@/entities/tokopedia-status";

import { useAuth } from "@/features/auth/model/AuthProvider";

interface WebsiteProduct {
  id: string;
  name: string;
  slug: string;
  sku?: string;
  price: number;
}

const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
const fmtDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      })
    : "";
/** Accepts "0,9" as well as "0.9". */
const toNumber = (s: string) => Number(s.trim().replace(",", "."));

const EXAMPLE_WEB_PRICE = 1_000_000;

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

/** Same public source the Etsy sync uses for the automatic rate. */
async function loadTodayRate(): Promise<number | null> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" });
    const json = (await res.json()) as { rates?: { IDR?: number } };
    return json.rates?.IDR ? Number(json.rates.IDR) : null;
  } catch {
    return null;
  }
}

interface Draft {
  tokopedia_mode: PriceMode;
  tokopedia_faktor: string;
  etsy_mode: PriceMode;
  etsy_faktor: string;
  etsy_kurs_mode: KursMode;
  etsy_kurs_manual: string;
}

const toDraft = (s: MarketplacePriceSettings): Draft => ({
  tokopedia_mode: s.tokopedia_mode,
  tokopedia_faktor: String(s.tokopedia_faktor).replace(".", ","),
  etsy_mode: s.etsy_mode,
  etsy_faktor: String(s.etsy_faktor).replace(".", ","),
  etsy_kurs_mode: s.etsy_kurs_mode,
  etsy_kurs_manual: String(s.etsy_kurs_manual),
});

function validate(d: Draft): { settings: MarketplacePriceSettings | null; errors: Partial<Record<keyof Draft, string>> } {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const tf = toNumber(d.tokopedia_faktor);
  const ef = toNumber(d.etsy_faktor);
  const kurs = toNumber(d.etsy_kurs_manual.replace(/\./g, ""));
  const faktorMsg = `Isi angka ${FAKTOR_RANGE.min}–${FAKTOR_RANGE.max}`;
  if (!(tf >= FAKTOR_RANGE.min && tf <= FAKTOR_RANGE.max)) errors.tokopedia_faktor = faktorMsg;
  if (!(ef >= FAKTOR_RANGE.min && ef <= FAKTOR_RANGE.max)) errors.etsy_faktor = faktorMsg;
  if (!(kurs >= KURS_RANGE.min && kurs <= KURS_RANGE.max))
    errors.etsy_kurs_manual = `Isi kurs ${KURS_RANGE.min.toLocaleString("id-ID")}–${KURS_RANGE.max.toLocaleString("id-ID")}`;
  if (Object.keys(errors).length) return { settings: null, errors };
  return {
    settings: {
      tokopedia_mode: d.tokopedia_mode,
      tokopedia_faktor: tf,
      etsy_mode: d.etsy_mode,
      etsy_faktor: ef,
      etsy_kurs_mode: d.etsy_kurs_mode,
      etsy_kurs_manual: kurs,
    },
    errors,
  };
}

export default function PriceSettingsPage() {
  const { user } = useAuth();
  const { settings, setSettings, saved, setSaved, loading, error } = useMarketplacePriceSettings();
  const { data: status } = useTokopediaStatus();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [products, setProducts] = useState<WebsiteProduct[]>([]);
  const [todayRate, setTodayRate] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!loading) setDraft(toDraft(settings));
  }, [loading, settings]);

  useEffect(() => {
    loadWebsiteProducts().then(setProducts).catch(() => setProducts([]));
    void loadTodayRate().then(setTodayRate);
  }, []);

  const { settings: next, errors } = useMemo(
    () => (draft ? validate(draft) : { settings: null, errors: {} }),
    [draft],
  );
  const dirty = !!draft && !!next && JSON.stringify(toDraft(next)) !== JSON.stringify(toDraft(settings));
  const shown = next ?? settings;
  const kursUsed =
    shown.etsy_kurs_mode === "otomatis" ? (todayRate ?? shown.etsy_kurs_manual) : shown.etsy_kurs_manual;

  const rows = useMemo(
    () =>
      products.map((p) => {
        const listing = tokopediaListing(status, p.sku);
        const now = listing?.price;
        const target = tokopediaPrice(p.price, shown);
        return { p, listing, now, target, changes: !!listing && !!now && Math.abs(now - target) >= 1 };
      }),
    [products, status, shown],
  );
  const changing = rows.filter((r) => r.changes);

  async function handleSave() {
    if (!next) return;
    if (
      changing.length &&
      !window.confirm(
        `${changing.length} produk di Tokopedia akan berubah harga pada sinkron berikutnya (±15 menit). Lanjut simpan?`,
      )
    )
      return;
    setSaving(true);
    setMessage(null);
    try {
      const value = await saveMarketplacePriceSettings(next, user?.full_name || user?.email);
      setSettings(value);
      setSaved(true);
      setMessage({
        ok: true,
        text: "Tersimpan. n8n menyalin pengaturan ini dalam ±5 menit, lalu harga Tokopedia & Etsy disesuaikan pada sinkron berikutnya.",
      });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof HttpError ? e.message : "Gagal menyimpan pengaturan" });
    } finally {
      setSaving(false);
    }
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-800">Pengaturan Harga Marketplace</h1>
        <p className="text-sm text-gray-400">
          Harga di marketplace dibedakan dari harga website untuk menutup fee platform dan pajak.
          Harga website tetap menjadi patokan.
        </p>
      </div>

      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {loading || !draft ? (
        <p className="text-sm text-gray-400">Memuat…</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Tokopedia */}
            <section className="flex flex-col gap-4 rounded-xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/marketplaces/tokopedia.png" alt="" className="h-9 w-9" />
                <div>
                  <h2 className="font-semibold text-gray-800">Tokopedia / TikTok Shop</h2>
                  <p className="text-xs text-gray-400">Rupiah, dibulatkan ke atas ke ribuan</p>
                </div>
              </div>
              <FormulaFields
                mode={draft.tokopedia_mode}
                faktor={draft.tokopedia_faktor}
                error={errors.tokopedia_faktor}
                onMode={(v) => set("tokopedia_mode", v)}
                onFaktor={(v) => set("tokopedia_faktor", v)}
              />
              <Example
                formula={next ? formulaLabel(next.tokopedia_mode, next.tokopedia_faktor) : "—"}
                result={next ? rupiah(tokopediaPrice(EXAMPLE_WEB_PRICE, next)) : "—"}
              />
            </section>

            {/* Etsy */}
            <section className="flex flex-col gap-4 rounded-xl bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500 text-lg font-bold text-white">
                  E
                </span>
                <div>
                  <h2 className="font-semibold text-gray-800">Etsy</h2>
                  <p className="text-xs text-gray-400">Dolar AS (USD), 1 angka di belakang koma</p>
                </div>
              </div>
              <FormulaFields
                mode={draft.etsy_mode}
                faktor={draft.etsy_faktor}
                error={errors.etsy_faktor}
                onMode={(v) => set("etsy_mode", v)}
                onFaktor={(v) => set("etsy_faktor", v)}
              />
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-gray-700">Kurs Rupiah per 1 USD</span>
                <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                  {(
                    [
                      ["manual", "Angka tetap"],
                      ["otomatis", "Otomatis (kurs harian)"],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k} className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        checked={draft.etsy_kurs_mode === k}
                        onChange={() => set("etsy_kurs_mode", k)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">Rp</span>
                  <input
                    inputMode="numeric"
                    value={draft.etsy_kurs_manual}
                    onChange={(e) => set("etsy_kurs_manual", e.target.value)}
                    disabled={draft.etsy_kurs_mode === "otomatis"}
                    className="w-36 rounded-lg border border-gray-200 px-3 py-2 text-sm tabular-nums disabled:bg-gray-50 disabled:text-gray-400"
                  />
                </div>
                {errors.etsy_kurs_manual ? (
                  <p className="text-xs text-red-500">{errors.etsy_kurs_manual}</p>
                ) : null}
                <p className="text-xs text-gray-400">
                  {todayRate
                    ? `Kurs hari ini (open.er-api.com): Rp${Math.round(todayRate).toLocaleString("id-ID")}.`
                    : "Kurs hari ini tidak bisa dimuat."}{" "}
                  Mode otomatis memakai kurs ini dan diperbarui tiap sinkron.
                </p>
              </div>
              <Example
                formula={
                  next
                    ? `${formulaLabel(next.etsy_mode, next.etsy_faktor)} ÷ ${Math.round(kursUsed).toLocaleString("id-ID")}`
                    : "—"
                }
                result={next ? usd(etsyPrice(EXAMPLE_WEB_PRICE, next, kursUsed)) : "—"}
              />
            </section>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!next || saving || (saved && !dirty)}
              className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Menyimpan…" : "Simpan pengaturan"}
            </button>
            {dirty ? (
              <button
                type="button"
                onClick={() => setDraft(toDraft(settings))}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Batalkan perubahan
              </button>
            ) : null}
            <p className="flex-1 text-xs text-gray-400">
              {saved
                ? `Terakhir disimpan ${fmtDate(settings.updated_at)}${settings.updated_by ? ` oleh ${settings.updated_by}` : ""}.`
                : "Belum pernah disimpan dari panel ini; sinkron memakai nilai yang tertera."}{" "}
              {changing.length
                ? `${changing.length} produk Tokopedia akan berubah harga.`
                : "Tidak ada harga Tokopedia yang berubah."}
            </p>
            {message ? (
              <p className={`w-full text-sm ${message.ok ? "text-emerald-600" : "text-red-500"}`}>
                {message.text}
              </p>
            ) : null}
          </div>

          {/* Preview */}
          <div className="rounded-xl bg-white shadow-sm">
            <div className="border-b border-gray-50 p-4">
              <h2 className="font-semibold text-gray-800">Pratinjau harga per produk</h2>
              <p className="text-xs text-gray-400">
                Dengan pengaturan di atas. Etsy hanya menyesuaikan listing yang SKU-nya sama dengan
                website.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-gray-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Produk</th>
                    <th className="px-4 py-3 font-medium">Harga web</th>
                    <th className="px-4 py-3 font-medium">Tokopedia sekarang</th>
                    <th className="px-4 py-3 font-medium">Tokopedia baru</th>
                    <th className="px-4 py-3 font-medium">Etsy</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ p, listing, now, target, changes }) => (
                    <tr key={p.id} className="border-t border-gray-50">
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/products/${p.slug}`}
                          target="_blank"
                          className="font-medium text-gray-700 hover:text-emerald-600"
                        >
                          {p.name}
                        </Link>
                        {p.sku ? <p className="font-mono text-[11px] text-gray-400">{p.sku}</p> : null}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-gray-600">{rupiah(p.price)}</td>
                      <td className="px-4 py-2.5 tabular-nums text-gray-600">
                        {now ? rupiah(now) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums">
                        {listing ? (
                          <span className={changes ? "font-medium text-amber-600" : "text-gray-600"}>
                            {rupiah(target)}
                            {changes && now ? (
                              <span className="ml-1 text-xs">
                                ({target > now ? "+" : "−"}
                                {rupiah(Math.abs(target - now))})
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-gray-300" title="Belum ada di Tokopedia">
                            {rupiah(target)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-gray-600">
                        {usd(etsyPrice(p.price, shown, kursUsed))}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                        Memuat produk…
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function FormulaFields({
  mode,
  faktor,
  error,
  onMode,
  onFaktor,
}: {
  mode: PriceMode;
  faktor: string;
  error?: string;
  onMode: (v: PriceMode) => void;
  onFaktor: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-gray-700">Rumus</span>
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <span>Harga web</span>
        <select
          value={mode}
          onChange={(e) => onMode(e.target.value as PriceMode)}
          className="rounded-lg border border-gray-200 px-2 py-2 text-sm"
        >
          <option value="bagi">dibagi (÷)</option>
          <option value="kali">dikali (×)</option>
        </select>
        <input
          inputMode="decimal"
          value={faktor}
          onChange={(e) => onFaktor(e.target.value)}
          className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-sm tabular-nums"
        />
      </div>
      {error ? <p className="text-xs text-red-500">{error}</p> : null}
      <p className="text-xs text-gray-400">
        Contoh: dibagi 0,9 berarti setelah potongan fee/pajak 10%, yang diterima sama dengan harga
        web.
      </p>
    </div>
  );
}

function Example({ formula, result }: { formula: string; result: string }) {
  return (
    <div className="rounded-lg bg-gray-50 px-4 py-3 text-sm">
      <p className="text-xs text-gray-400">Contoh harga web {rupiah(EXAMPLE_WEB_PRICE)}</p>
      <p className="text-gray-600">
        {formula} = <span className="font-semibold text-gray-800">{result}</span>
      </p>
    </div>
  );
}
