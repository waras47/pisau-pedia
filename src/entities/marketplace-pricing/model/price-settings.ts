/**
 * Marketplace price rules, edited in the admin panel (/pisaupedia/admin/pengaturan-harga)
 * and stored in site_contents. n8n copies them every 5 minutes into its data table
 * "Pengaturan Harga Marketplace", which the Tokopedia and Etsy sync workflows read.
 * The formulas below must stay identical to the n8n code.
 */
export const MARKETPLACE_PRICE_SETTINGS_KEY = "marketplace_price_settings";

/** "bagi": web price ÷ factor (e.g. ÷0.9 so 10% fee leaves the web price); "kali": web price × factor. */
export type PriceMode = "bagi" | "kali";
export type KursMode = "manual" | "otomatis";

export interface MarketplacePriceSettings {
  tokopedia_mode: PriceMode;
  tokopedia_faktor: number;
  etsy_mode: PriceMode;
  etsy_faktor: number;
  etsy_kurs_mode: KursMode;
  /** Rupiah per 1 USD, used when etsy_kurs_mode is "manual". */
  etsy_kurs_manual: number;
  updated_at?: string;
  updated_by?: string;
}

export const DEFAULT_PRICE_SETTINGS: MarketplacePriceSettings = {
  tokopedia_mode: "bagi",
  tokopedia_faktor: 0.9,
  etsy_mode: "bagi",
  etsy_faktor: 0.8,
  etsy_kurs_mode: "manual",
  etsy_kurs_manual: 16000,
};

/** Accepted ranges; n8n ignores values outside them. */
export const FAKTOR_RANGE = { min: 0.1, max: 10 } as const;
export const KURS_RANGE = { min: 5000, max: 100000 } as const;

const inRange = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : fallback;
};

export function normalizePriceSettings(raw: unknown): MarketplacePriceSettings {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_PRICE_SETTINGS;
  return {
    tokopedia_mode: v.tokopedia_mode === "kali" ? "kali" : "bagi",
    tokopedia_faktor: inRange(v.tokopedia_faktor, FAKTOR_RANGE.min, FAKTOR_RANGE.max, d.tokopedia_faktor),
    etsy_mode: v.etsy_mode === "kali" ? "kali" : "bagi",
    etsy_faktor: inRange(v.etsy_faktor, FAKTOR_RANGE.min, FAKTOR_RANGE.max, d.etsy_faktor),
    etsy_kurs_mode: v.etsy_kurs_mode === "otomatis" ? "otomatis" : "manual",
    etsy_kurs_manual: inRange(v.etsy_kurs_manual, KURS_RANGE.min, KURS_RANGE.max, d.etsy_kurs_manual),
    ...(typeof v.updated_at === "string" ? { updated_at: v.updated_at } : {}),
    ...(typeof v.updated_by === "string" ? { updated_by: v.updated_by } : {}),
  };
}

const apply = (web: number, mode: PriceMode, faktor: number) =>
  mode === "kali" ? web * faktor : web / faktor;

/** Tokopedia/TikTok Shop price in rupiah, rounded UP to the next thousand (same as n8n). */
export function tokopediaPrice(web: number, s: MarketplacePriceSettings): number {
  // Round first so float noise (e.g. 1000.0000001) does not push it up a whole thousand.
  return Math.ceil(Math.round(apply(web, s.tokopedia_mode, s.tokopedia_faktor)) / 1000) * 1000;
}

/** Etsy price in USD with one decimal, e.g. 78.1 (same as n8n). `kurs` = rupiah per USD actually used. */
export function etsyPrice(web: number, s: MarketplacePriceSettings, kurs: number): number {
  if (!kurs) return 0;
  return Math.round((apply(web, s.etsy_mode, s.etsy_faktor) / kurs) * 10) / 10;
}

/** Human-readable formula, e.g. "harga web ÷ 0,9". */
export function formulaLabel(mode: PriceMode, faktor: number): string {
  return `harga web ${mode === "kali" ? "×" : "÷"} ${faktor.toLocaleString("id-ID", { maximumFractionDigits: 4 })}`;
}
