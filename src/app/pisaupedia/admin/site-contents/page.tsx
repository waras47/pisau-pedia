"use client";

import { useCallback,useEffect, useRef, useState } from "react";

import { apiFetch } from "@/shared/api/client";
import { HttpError } from "@/shared/api/http-error";
import { uploadImage } from "@/shared/api/upload.api";
import { type CityMatch, searchCities } from "@/shared/lib/city-search";
import { parseLatLng } from "@/shared/lib/coordinates";
import { getInstagramEmbedUrl, getInstagramHandle, instagramProfileUrl } from "@/shared/lib/instagram";
import { getYoutubeVideoId } from "@/shared/lib/youtube";
import { InstagramEmbed } from "@/shared/ui/InstagramEmbed";
import { YoutubeEmbed } from "@/shared/ui/YoutubeEmbed";

import { DEFAULT_STORE_CONTACT, type StoreContact, toWhatsappDigits } from "@/entities/store-contact";

import {
  isHttpUrl,
  MARKETPLACE_SUGGESTIONS,
  type MarketplaceLink,
  type MarketplaceLinksSetting,
} from "@/widgets/marketplace-button/marketplace-links";
import {
  isHttpUrl as isPartnerUrl,
  type PartnerLogo,
  type PartnerLogosSetting,
} from "@/widgets/partner-logos/partner-logos";
import { type SalesMapLocation, type SalesMapSetting, toSalesMapPoints } from "@/widgets/world-map/sales-map";
import { WorldMapSvg } from "@/widgets/world-map/WorldMapSvg";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface SiteContentRow {
  id: string;
  key: string;
  value: unknown;
  created_at: string;
  updated_at: string;
}

interface HeroSlide {
  image: string;
  alt: string;
  alt_id: string;
  alt_en: string;
}

interface HeroText {
  eyebrow: string;
  eyebrow_id: string;
  eyebrow_en: string;
  title: string;
  title_id: string;
  title_en: string;
  subtitle: string;
  subtitle_id: string;
  subtitle_en: string;
  cta_primary: string;
  cta_primary_id: string;
  cta_primary_en: string;
  cta_secondary: string;
  cta_secondary_id: string;
  cta_secondary_en: string;
  footer: string;
  footer_id: string;
  footer_en: string;
  [key: string]: string;
}

interface CategoryBanner {
  title: string;
  title_id: string;
  title_en: string;
  description: string;
  description_id: string;
  description_en: string;
  cta: string;
  cta_id: string;
  cta_en: string;
  href: string;
  image: string;
}

interface BrowseCategory {
  title: string;
  title_id: string;
  title_en: string;
  href: string;
  image: string;
}

interface FeaturedBanner {
  badge: string;
  badge_id: string;
  badge_en: string;
  title: string;
  title_id: string;
  title_en: string;
  description: string;
  description_id: string;
  description_en: string;
  cta: string;
  cta_id: string;
  cta_en: string;
  image: string;
}

interface ExchangeRateOverride {
  mode: "auto" | "manual";
  usd_to_idr: number;
}

/* ------------------------------------------------------------------ */
/*  Defaults                                                           */
/* ------------------------------------------------------------------ */

const defaultHeroSlides: HeroSlide[] = [{ image: "", alt: "", alt_id: "", alt_en: "" }];
const defaultHeroText: HeroText = {
  eyebrow: "", eyebrow_id: "", eyebrow_en: "",
  title: "", title_id: "", title_en: "",
  subtitle: "", subtitle_id: "", subtitle_en: "",
  cta_primary: "", cta_primary_id: "", cta_primary_en: "",
  cta_secondary: "", cta_secondary_id: "", cta_secondary_en: "",
  footer: "", footer_id: "", footer_en: "",
};
const defaultCategoryBanners: CategoryBanner[] = [
  { title: "", title_id: "", title_en: "", description: "", description_id: "", description_en: "", cta: "", cta_id: "", cta_en: "", href: "", image: "" },
  { title: "", title_id: "", title_en: "", description: "", description_id: "", description_en: "", cta: "", cta_id: "", cta_en: "", href: "", image: "" },
];
const defaultBrowseCategories: BrowseCategory[] = [
  { title: "", title_id: "", title_en: "", href: "", image: "" },
  { title: "", title_id: "", title_en: "", href: "", image: "" },
  { title: "", title_id: "", title_en: "", href: "", image: "" },
];
const defaultFeaturedBanner: FeaturedBanner = {
  badge: "", badge_id: "", badge_en: "",
  title: "", title_id: "", title_en: "",
  description: "", description_id: "", description_en: "",
  cta: "", cta_id: "", cta_en: "",
  image: "",
};
const defaultExchangeRateOverride: ExchangeRateOverride = { mode: "auto", usd_to_idr: 0 };

// Homepage YouTube row (3 panels between "Our Knives" and Category Banners).
interface HomepageVideo {
  url: string;
  title: string;
  title_id: string;
  title_en: string;
}
const HOMEPAGE_VIDEO_SLOTS = 3;
const emptyHomepageVideo: HomepageVideo = { url: "", title: "", title_id: "", title_en: "" };
const defaultHomepageVideos: HomepageVideo[] = Array.from({ length: HOMEPAGE_VIDEO_SLOTS }, () => ({ ...emptyHomepageVideo }));

// Homepage Instagram block: follow CTA + one row of 4 official post embeds.
interface InstagramFeedSetting {
  account: string;
  posts: string[];
}
const INSTAGRAM_POST_SLOTS = 4;
const defaultInstagramFeed: InstagramFeedSetting = {
  account: "",
  posts: Array.from({ length: INSTAGRAM_POST_SLOTS }, () => ""),
};

function instagramFeedErrors(value: unknown): string[] {
  const v = value as Partial<InstagramFeedSetting> | undefined;
  const errors: string[] = [];
  const account = v?.account?.trim() ?? "";
  if (account && !getInstagramHandle(account)) errors.push("alamat akun tidak valid");
  if (!account && (v?.posts ?? []).some((p) => p?.trim())) errors.push("isi alamat akun dulu");
  (v?.posts ?? []).forEach((p, i) => {
    if (p?.trim() && !getInstagramEmbedUrl(p)) errors.push(`link postingan ${i + 1} bukan postingan Instagram`);
  });
  return errors;
}

// Store contact (footer, WhatsApp button, Contact page, checkout, policies).
function storeContactErrors(value: unknown): string[] {
  const v = (value ?? {}) as Partial<StoreContact>;
  const errors: string[] = [];
  if (!v.address?.trim()) errors.push("alamat wajib diisi");
  if (!toWhatsappDigits(v.whatsapp ?? "")) errors.push("nomor WhatsApp tidak valid");
  if (v.phone?.trim() && !toWhatsappDigits(v.phone)) errors.push("nomor telepon tidak valid");
  if (v.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errors.push("email tidak valid");
  if (v.maps_url?.trim() && !/^https?:\/\//i.test(v.maps_url.trim())) errors.push("link Google Maps harus diawali https://");
  return errors;
}

// Homepage world map of places knives were sold to.
const emptySalesLocation: SalesMapLocation = { city: "", country: "", coords: "" };
const defaultSalesMap: SalesMapSetting = { locations: [] };

function salesMapErrors(value: unknown): string[] {
  const list = (value as Partial<SalesMapSetting> | undefined)?.locations ?? [];
  const errors: string[] = [];
  list.forEach((loc, i) => {
    const filled = !!(loc.city?.trim() || loc.country?.trim() || loc.coords?.trim());
    if (!filled) return;
    if (!parseLatLng(loc.coords)) errors.push(`koordinat baris ${i + 1} tidak valid`);
    if (!loc.city?.trim() && !loc.country?.trim()) errors.push(`isi kota atau negara di baris ${i + 1}`);
  });
  return errors;
}

// Couriers offered at checkout. Codes match the backend's allow-list (RajaOngkir).
interface ShippingCouriersSetting {
  couriers: string[];
  /** Box + wrapping weight added to every parcel (grams). Default 250. */
  packaging_grams?: number;
}
const SHIPPING_COURIER_OPTIONS: { code: string; name: string }[] = [
  { code: "jne", name: "JNE" },
  { code: "sicepat", name: "SiCepat" },
  { code: "jnt", name: "J&T Express" },
  { code: "tiki", name: "TIKI" },
  { code: "pos", name: "POS Indonesia" },
  { code: "ninja", name: "Ninja Xpress" },
  { code: "ide", name: "ID Express (IDE)" },
  { code: "sap", name: "SAP Express" },
  { code: "anteraja", name: "AnterAja" },
  { code: "lion", name: "Lion Parcel" },
  { code: "wahana", name: "Wahana" },
  { code: "sentral", name: "Sentral Cargo" },
  { code: "ncs", name: "NCS" },
];
// Until the admin saves a choice, checkout uses these (same as the backend default).
const defaultShippingCouriers: ShippingCouriersSetting = {
  couriers: ["jne", "sicepat", "jnt", "tiki", "pos", "ninja", "ide", "sap"],
};

// Marketplace shortcuts popup next to the WhatsApp button.
const defaultMarketplaceLinks: MarketplaceLinksSetting = { links: [] };

function marketplaceLinksErrors(value: unknown): string[] {
  const list = (value as Partial<MarketplaceLinksSetting> | undefined)?.links ?? [];
  const errors: string[] = [];
  list.forEach((l, i) => {
    if (!l.name?.trim() && !l.url?.trim()) return;
    if (!l.name?.trim()) errors.push(`isi nama marketplace di baris ${i + 1}`);
    if (!isHttpUrl(l.url)) errors.push(`link baris ${i + 1} harus diawali https://`);
  });
  return errors;
}

// Homepage partner logo strip (below the trust badges).
const defaultPartnerLogos: PartnerLogosSetting = { title_id: "", title_en: "", partners: [] };
const emptyPartner: PartnerLogo = { name: "", logo: "", url: "" };

function partnerLogosErrors(value: unknown): string[] {
  const list = (value as Partial<PartnerLogosSetting> | undefined)?.partners ?? [];
  const errors: string[] = [];
  list.forEach((p, i) => {
    if (!p.name?.trim() && !p.logo?.trim() && !p.url?.trim()) return;
    if (!p.logo?.trim()) errors.push(`upload logo partner ${i + 1}`);
    if (!p.name?.trim()) errors.push(`isi nama partner ${i + 1}`);
    if (p.url?.trim() && !isPartnerUrl(p.url)) errors.push(`link partner ${i + 1} harus diawali https://`);
  });
  return errors;
}

function invalidHomepageVideoSlots(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return (value as HomepageVideo[]).flatMap((v, i) =>
    v?.url?.trim() && !getYoutubeVideoId(v.url) ? [i + 1] : [],
  );
}

/* ------------------------------------------------------------------ */
/*  Section config                                                     */
/* ------------------------------------------------------------------ */

const SECTION_KEYS = [
  "store_contact",
  "hero_slides",
  "hero_text",
  "category_banners",
  "browse_categories",
  "featured_banner",
  "homepage_videos",
  "instagram_feed",
  "sales_map",
  "marketplace_links",
  "partner_logos",
  "shipping_couriers",
  "exchange_rate_override",
] as const;

type SectionKey = (typeof SECTION_KEYS)[number];

const SECTION_LABELS: Record<SectionKey, string> = {
  store_contact: "Kontak & Alamat Toko (footer, tombol WhatsApp, halaman Contact)",
  hero_slides: "Hero Slides",
  hero_text: "Hero Text",
  category_banners: "Category Banners",
  browse_categories: "Browse Categories (Jelajahi Koleksi)",
  featured_banner: "Featured Banner",
  homepage_videos: "Video YouTube Beranda (3 panel)",
  instagram_feed: "Instagram Beranda (akun + 4 postingan)",
  sales_map: "Peta Penjualan Dunia (beranda)",
  marketplace_links: "Link Marketplace (tombol di sebelah WhatsApp)",
  partner_logos: "Logo Partner (beranda)",
  shipping_couriers: "Kurir Pengiriman (pilihan kurir saat checkout)",
  exchange_rate_override: "Kurs Mata Uang (USD/IDR)",
};

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function SiteContentsPage() {
  const [data, setData] = useState<Record<string, unknown>>({});
  const [savedData, setSavedData] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  const showToast = useCallback((msg: string, type: "ok" | "err") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const rows = await apiFetch<SiteContentRow[]>("/admin/site-contents");
        const map: Record<string, unknown> = {};
        for (const r of rows) map[r.key] = r.value;
        setData({ ...map });
        setSavedData({ ...map });
      } catch (err) {
        showToast(err instanceof HttpError ? err.message : "Gagal memuat konten", "err");
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

  function toggleSection(key: string) {
    setOpenSections((p) => ({ ...p, [key]: !p[key] }));
  }

  function updateSection(key: string, value: unknown) {
    setData((p) => ({ ...p, [key]: value }));
  }

  function isModified(key: string) {
    return JSON.stringify(data[key]) !== JSON.stringify(savedData[key]);
  }

  async function handleSave(key: string) {
    let value = data[key];
    if (key === "store_contact") {
      const errors = storeContactErrors(data[key] ?? DEFAULT_STORE_CONTACT);
      if (errors.length > 0) {
        showToast(`Kontak: ${errors.join(", ")}`, "err");
        return;
      }
    }
    if (key === "instagram_feed") {
      const errors = instagramFeedErrors(data[key]);
      if (errors.length > 0) {
        showToast(`Instagram: ${errors.join(", ")}`, "err");
        return;
      }
    }
    if (key === "sales_map") {
      const errors = salesMapErrors(data[key]);
      if (errors.length > 0) {
        showToast(`Peta: ${errors.join(", ")}`, "err");
        return;
      }
      // Drop fully empty rows before saving.
      value = {
        locations: ((value as SalesMapSetting | undefined)?.locations ?? []).filter(
          (l) => l.city?.trim() || l.country?.trim() || l.coords?.trim(),
        ),
      } satisfies SalesMapSetting;
    }
    if (key === "shipping_couriers") {
      const picked = (value as ShippingCouriersSetting | undefined)?.couriers ?? defaultShippingCouriers.couriers;
      if (picked.length === 0) {
        showToast("Kurir: pilih minimal satu kurir", "err");
        return;
      }
      const pk = (value as ShippingCouriersSetting | undefined)?.packaging_grams;
      if (pk !== undefined && (!Number.isFinite(pk) || pk < 0 || pk > 5000)) {
        showToast("Kurir: berat kemasan harus 0–5000 gram", "err");
        return;
      }
      value = { couriers: picked, packaging_grams: pk ?? 250 } satisfies ShippingCouriersSetting;
    }
    if (key === "marketplace_links") {
      const errors = marketplaceLinksErrors(data[key]);
      if (errors.length > 0) {
        showToast(`Marketplace: ${errors.join(", ")}`, "err");
        return;
      }
      // Drop fully empty rows and trim before saving.
      value = {
        links: ((value as MarketplaceLinksSetting | undefined)?.links ?? [])
          .filter((l) => l.name?.trim() || l.url?.trim())
          .map((l) => ({ name: l.name.trim(), url: l.url.trim(), ...(l.logo?.trim() ? { logo: l.logo.trim() } : {}) })),
      } satisfies MarketplaceLinksSetting;
    }
    if (key === "partner_logos") {
      const errors = partnerLogosErrors(data[key]);
      if (errors.length > 0) {
        showToast(`Partner: ${errors.join(", ")}`, "err");
        return;
      }
      const v = (value as PartnerLogosSetting | undefined) ?? defaultPartnerLogos;
      // Drop fully empty rows and trim before saving.
      value = {
        title_id: v.title_id?.trim() ?? "",
        title_en: v.title_en?.trim() ?? "",
        partners: (v.partners ?? [])
          .filter((p) => p.name?.trim() || p.logo?.trim() || p.url?.trim())
          .map((p) => ({ name: p.name.trim(), logo: p.logo.trim(), url: p.url?.trim() ?? "" })),
      } satisfies PartnerLogosSetting;
    }
    if (key === "homepage_videos") {
      const bad = invalidHomepageVideoSlots(data[key]);
      if (bad.length > 0) {
        showToast(`Link video ${bad.join(", ")} bukan video YouTube`, "err");
        return;
      }
    }
    setSaving((p) => ({ ...p, [key]: true }));
    try {
      await apiFetch("/admin/site-contents", {
        method: "PUT",
        body: JSON.stringify({ key, value }),
      });
      setData((p) => ({ ...p, [key]: value }));
      setSavedData((p) => ({ ...p, [key]: JSON.parse(JSON.stringify(value)) }));
      showToast(`${SECTION_LABELS[key as SectionKey]} berhasil disimpan`, "ok");
    } catch (err) {
      showToast(err instanceof HttpError ? err.message : "Gagal menyimpan", "err");
    } finally {
      setSaving((p) => ({ ...p, [key]: false }));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-gray-400">Memuat konten...</div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Konten Website</h1>
        <p className="text-sm text-gray-400">Kelola konten dinamis halaman utama (multi-bahasa ID/EN)</p>
      </div>

      {/* Sections */}
      {SECTION_KEYS.map((key) => {
        const open = openSections[key] ?? false;
        const modified = isModified(key);
        return (
          <div key={key} className="rounded-xl bg-white shadow-sm">
            <button
              type="button"
              onClick={() => toggleSection(key)}
              className="flex w-full items-center gap-3 px-6 py-4"
            >
              <ChevronIcon open={open} />
              <span className="flex-1 text-left text-sm font-semibold text-gray-700">
                {SECTION_LABELS[key]}
              </span>
              {modified && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-600">
                  Belum disimpan
                </span>
              )}
              {!modified && savedData[key] !== undefined && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600">
                  Tersimpan
                </span>
              )}
            </button>
            {open && (
              <div className="border-t border-gray-100 px-6 py-5">
                <SectionForm
                  sectionKey={key}
                  value={data[key]}
                  onChange={(v) => updateSection(key, v)}
                />
                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={saving[key] || !modified}
                    onClick={() => handleSave(key)}
                    className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-600 disabled:opacity-40"
                  >
                    {saving[key] ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <GlobalStyles />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-lg px-5 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === "ok" ? "bg-emerald-500" : "bg-red-500"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Section form router                                                */
/* ------------------------------------------------------------------ */

function SectionForm({
  sectionKey,
  value,
  onChange,
}: {
  sectionKey: SectionKey;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  switch (sectionKey) {
    case "store_contact":
      return <StoreContactForm value={{ ...DEFAULT_STORE_CONTACT, ...(value as Partial<StoreContact> | undefined) }} onChange={onChange} />;
    case "hero_slides":
      return <HeroSlidesForm value={(value as HeroSlide[] | undefined) ?? defaultHeroSlides} onChange={onChange} />;
    case "hero_text":
      return <HeroTextForm value={(value as HeroText | undefined) ?? defaultHeroText} onChange={onChange} />;
    case "category_banners":
      return <CategoryBannersForm value={(value as CategoryBanner[] | undefined) ?? defaultCategoryBanners} onChange={onChange} />;
    case "browse_categories":
      return <BrowseCategoriesForm value={(value as BrowseCategory[] | undefined) ?? defaultBrowseCategories} onChange={onChange} />;
    case "featured_banner":
      return <FeaturedBannerForm value={(value as FeaturedBanner | undefined) ?? defaultFeaturedBanner} onChange={onChange} />;
    case "homepage_videos":
      return <HomepageVideosForm value={(value as HomepageVideo[] | undefined) ?? defaultHomepageVideos} onChange={onChange} />;
    case "instagram_feed":
      return <InstagramFeedForm value={(value as InstagramFeedSetting | undefined) ?? defaultInstagramFeed} onChange={onChange} />;
    case "sales_map":
      return <SalesMapForm value={(value as SalesMapSetting | undefined) ?? defaultSalesMap} onChange={onChange} />;
    case "marketplace_links":
      return <MarketplaceLinksForm value={(value as MarketplaceLinksSetting | undefined) ?? defaultMarketplaceLinks} onChange={onChange} />;
    case "partner_logos":
      return <PartnerLogosForm value={{ ...defaultPartnerLogos, ...(value as Partial<PartnerLogosSetting> | undefined) }} onChange={onChange} />;
    case "shipping_couriers":
      return <ShippingCouriersForm value={(value as ShippingCouriersSetting | undefined) ?? defaultShippingCouriers} onChange={onChange} />;
    case "exchange_rate_override":
      return <ExchangeRateForm value={(value as ExchangeRateOverride | undefined) ?? defaultExchangeRateOverride} onChange={onChange} />;
  }
}

/* ------------------------------------------------------------------ */
/*  Bilingual field pair                                                */
/* ------------------------------------------------------------------ */

function BilingualField({
  label,
  valueId,
  valueEn,
  onChangeId,
  onChangeEn,
  full,
  multiline,
}: {
  label: string;
  valueId: string;
  valueEn: string;
  onChangeId: (v: string) => void;
  onChangeEn: (v: string) => void;
  full?: boolean;
  multiline?: boolean;
}) {
  return (
    <div className={`flex flex-col gap-2 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-medium text-blue-500">🇮🇩 Indonesia</span>
          {multiline ? (
            <textarea rows={3} value={valueId} onChange={(e) => onChangeId(e.target.value)} className="sc-input resize-none" />
          ) : (
            <input type="text" value={valueId} onChange={(e) => onChangeId(e.target.value)} className="sc-input" />
          )}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-medium text-red-500">🇬🇧 English</span>
          {multiline ? (
            <textarea rows={3} value={valueEn} onChange={(e) => onChangeEn(e.target.value)} className="sc-input resize-none" />
          ) : (
            <input type="text" value={valueEn} onChange={(e) => onChangeEn(e.target.value)} className="sc-input" />
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero Slides                                                        */
/* ------------------------------------------------------------------ */

function HeroSlidesForm({ value, onChange }: { value: HeroSlide[]; onChange: (v: HeroSlide[]) => void }) {
  function update(idx: number, patch: Partial<HeroSlide>) {
    const next = value.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange(next);
  }
  function add() {
    onChange([...value, { image: "", alt: "", alt_id: "", alt_en: "" }]);
  }
  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  return (
    <div className="flex flex-col gap-4">
      {value.map((slide, idx) => (
        <div key={idx} className="rounded-lg border border-gray-100 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Slide {idx + 1}</span>
            {value.length > 1 && (
              <button type="button" onClick={() => remove(idx)} className="text-xs text-red-500 hover:underline">Hapus</button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ImageUploadField
              label="Gambar"
              value={slide.image}
              onUploaded={(url) => update(idx, { image: url })}
            />
            <BilingualField
              label="Alt Text"
              valueId={slide.alt_id || slide.alt || ""}
              valueEn={slide.alt_en || ""}
              onChangeId={(v) => update(idx, { alt_id: v, alt: v })}
              onChangeEn={(v) => update(idx, { alt_en: v })}
            />
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className="self-start rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-500 hover:border-emerald-400 hover:text-emerald-600">
        + Tambah Slide
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero Text                                                          */
/* ------------------------------------------------------------------ */

function HeroTextForm({ value, onChange }: { value: HeroText; onChange: (v: HeroText) => void }) {
  function updateBilingual(field: string, lang: "id" | "en", val: string) {
    const patch: Record<string, string> = { [`${field}_${lang}`]: val };
    if (lang === "id") patch[field] = val;
    onChange({ ...value, ...patch });
  }

  const fields: { key: string; label: string }[] = [
    { key: "eyebrow", label: "Eyebrow" },
    { key: "title", label: "Title" },
    { key: "subtitle", label: "Subtitle" },
    { key: "cta_primary", label: "CTA Primary" },
    { key: "cta_secondary", label: "CTA Secondary" },
    { key: "footer", label: "Footer" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <BilingualField
          key={f.key}
          label={f.label}
          valueId={value[`${f.key}_id`] || value[f.key] || ""}
          valueEn={value[`${f.key}_en`] || ""}
          onChangeId={(v) => updateBilingual(f.key, "id", v)}
          onChangeEn={(v) => updateBilingual(f.key, "en", v)}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Category Banners                                                   */
/* ------------------------------------------------------------------ */

function CategoryBannersForm({ value, onChange }: { value: CategoryBanner[]; onChange: (v: CategoryBanner[]) => void }) {
  function update(idx: number, patch: Partial<CategoryBanner>) {
    const next = value.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChange(next);
  }
  function updateBilingual(idx: number, field: string, lang: "id" | "en", val: string) {
    const patch: Record<string, string> = { [`${field}_${lang}`]: val };
    if (lang === "id") patch[field] = val;
    update(idx, patch as Partial<CategoryBanner>);
  }
  function add() {
    onChange([...value, { title: "", title_id: "", title_en: "", description: "", description_id: "", description_en: "", cta: "", cta_id: "", cta_en: "", href: "", image: "" }]);
  }
  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  return (
    <div className="flex flex-col gap-4">
      {value.map((banner, idx) => (
        <div key={idx} className="rounded-lg border border-gray-100 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Banner {idx + 1}</span>
            {value.length > 1 && (
              <button type="button" onClick={() => remove(idx)} className="text-xs text-red-500 hover:underline">Hapus</button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BilingualField
              label="Judul"
              valueId={banner.title_id || banner.title || ""}
              valueEn={banner.title_en || ""}
              onChangeId={(v) => updateBilingual(idx, "title", "id", v)}
              onChangeEn={(v) => updateBilingual(idx, "title", "en", v)}
            />
            <BilingualField
              label="Deskripsi"
              valueId={banner.description_id || banner.description || ""}
              valueEn={banner.description_en || ""}
              onChangeId={(v) => updateBilingual(idx, "description", "id", v)}
              onChangeEn={(v) => updateBilingual(idx, "description", "en", v)}
            />
            <BilingualField
              label="Teks CTA"
              valueId={banner.cta_id || banner.cta || ""}
              valueEn={banner.cta_en || ""}
              onChangeId={(v) => updateBilingual(idx, "cta", "id", v)}
              onChangeEn={(v) => updateBilingual(idx, "cta", "en", v)}
            />
            <Field label="Link (href)">
              <input type="text" value={banner.href} onChange={(e) => update(idx, { href: e.target.value })} className="sc-input" />
            </Field>
            <ImageUploadField label="Gambar" value={banner.image} onUploaded={(url) => update(idx, { image: url })} />
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className="self-start rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-500 hover:border-emerald-400 hover:text-emerald-600">
        + Tambah Banner
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Browse Categories                                                  */
/* ------------------------------------------------------------------ */

// Homepage "Jelajahi Koleksi Kami" shows two rows of 3; keep in sync with
// BROWSE_CATEGORIES_MAX in src/widgets/browse-categories/BrowseCategories.tsx.
const BROWSE_CATEGORIES_MAX = 6;

function BrowseCategoriesForm({ value, onChange }: { value: BrowseCategory[]; onChange: (v: BrowseCategory[]) => void }) {
  function update(idx: number, patch: Partial<BrowseCategory>) {
    const next = value.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange(next);
  }
  function updateBilingual(idx: number, field: string, lang: "id" | "en", val: string) {
    const patch: Record<string, string> = { [`${field}_${lang}`]: val };
    if (lang === "id") patch[field] = val;
    update(idx, patch as Partial<BrowseCategory>);
  }
  function add() {
    onChange([...value, { title: "", title_id: "", title_en: "", href: "", image: "" }]);
  }
  function remove(idx: number) {
    onChange(value.filter((_, i) => i !== idx));
  }

  return (
    <div className="flex flex-col gap-4">
      {value.map((cat, idx) => (
        <div key={idx} className="rounded-lg border border-gray-100 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Kategori {idx + 1}</span>
            {value.length > 1 && (
              <button type="button" onClick={() => remove(idx)} className="text-xs text-red-500 hover:underline">Hapus</button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BilingualField
              label="Judul"
              valueId={cat.title_id || cat.title || ""}
              valueEn={cat.title_en || ""}
              onChangeId={(v) => updateBilingual(idx, "title", "id", v)}
              onChangeEn={(v) => updateBilingual(idx, "title", "en", v)}
            />
            <Field label="Link (href)">
              <input type="text" value={cat.href} onChange={(e) => update(idx, { href: e.target.value })} className="sc-input" />
            </Field>
            <ImageUploadField label="Gambar" value={cat.image} onUploaded={(url) => update(idx, { image: url })} />
          </div>
        </div>
      ))}
      {value.length < BROWSE_CATEGORIES_MAX ? (
        <button type="button" onClick={add} className="self-start rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-500 hover:border-emerald-400 hover:text-emerald-600">
          + Tambah Kategori
        </button>
      ) : (
        <p className="text-xs text-gray-400">
          Maksimal {BROWSE_CATEGORIES_MAX} kategori (2 baris × 3 kolom di beranda).
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Homepage YouTube videos                                            */
/* ------------------------------------------------------------------ */

function HomepageVideosForm({ value, onChange }: { value: HomepageVideo[]; onChange: (v: HomepageVideo[]) => void }) {
  // Always edit exactly 3 slots, padding older/shorter saved values.
  const slots = Array.from({ length: HOMEPAGE_VIDEO_SLOTS }, (_, i) => ({ ...emptyHomepageVideo, ...value[i] }));

  function update(idx: number, patch: Partial<HomepageVideo>) {
    onChange(slots.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  }
  function updateTitle(idx: number, lang: "id" | "en", val: string) {
    update(idx, lang === "id" ? { title_id: val, title: val } : { title_en: val });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-gray-400">
        Tampil di beranda antara &quot;Our Knives&quot; dan Category Banners, 3 video dalam satu baris.
        Slot yang dikosongkan tidak ditampilkan; kalau semua kosong, bagian ini disembunyikan.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {slots.map((video, idx) => {
          const url = video.url.trim();
          const invalid = !!url && !getYoutubeVideoId(url);
          return (
            <div key={idx} className="flex flex-col gap-3 rounded-lg border border-gray-100 p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Video {idx + 1}</span>
              <Field label="Link YouTube">
                <input
                  type="text"
                  value={video.url}
                  onChange={(e) => update(idx, { url: e.target.value })}
                  className="sc-input"
                  placeholder="https://www.youtube.com/watch?v=... atau kode <iframe>"
                />
              </Field>
              {invalid ? (
                <p className="text-xs text-red-500">Link tidak dikenali sebagai video YouTube.</p>
              ) : url ? (
                <YoutubeEmbed url={url} title={`Preview video ${idx + 1}`} className="rounded-lg" />
              ) : null}
              <BilingualField
                label="Judul (opsional)"
                valueId={video.title_id || video.title || ""}
                valueEn={video.title_en || ""}
                onChangeId={(v) => updateTitle(idx, "id", v)}
                onChangeEn={(v) => updateTitle(idx, "en", v)}
                full
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Store contact                                                      */
/* ------------------------------------------------------------------ */

function StoreContactForm({ value, onChange }: { value: StoreContact; onChange: (v: StoreContact) => void }) {
  const set = (field: keyof StoreContact, v: string) => onChange({ ...value, [field]: v });
  const wa = toWhatsappDigits(value.whatsapp);
  const phoneInvalid = !!value.phone.trim() && !toWhatsappDigits(value.phone);
  const mapsInvalid = !!value.maps_url.trim() && !/^https?:\/\//i.test(value.maps_url.trim());

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-gray-400">
        Dipakai di footer semua halaman, tombol WhatsApp hijau di pojok kanan bawah, halaman Contact, halaman Checkout,
        dan halaman kebijakan (Refund, Terms, Privacy). Perubahan tampil di website paling lambat 1 menit setelah disimpan.
      </p>
      <Field label="Alamat toko / workshop *">
        <textarea
          rows={3}
          value={value.address}
          onChange={(e) => set("address", e.target.value)}
          className="sc-input max-w-2xl resize-none"
        />
      </Field>
      <Field label="Link Google Maps">
        <input
          type="text"
          value={value.maps_url}
          onChange={(e) => set("maps_url", e.target.value)}
          className="sc-input max-w-2xl"
          placeholder="https://maps.app.goo.gl/..."
        />
        {mapsInvalid ? (
          <p className="text-xs text-red-500">Link harus diawali https://</p>
        ) : (
          <p className="text-xs text-gray-400">
            Dari Google Maps: buka lokasi → Bagikan → Salin link. Kosongkan bila tidak ingin menampilkan link peta.
          </p>
        )}
      </Field>
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <Field label="Nomor WhatsApp *">
          <input
            type="text"
            value={value.whatsapp}
            onChange={(e) => set("whatsapp", e.target.value)}
            className="sc-input"
            placeholder="0855-9991-117"
          />
          {wa ? (
            <p className="text-xs text-gray-400">
              Tombol chat membuka{" "}
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">
                wa.me/{wa}
              </a>
            </p>
          ) : (
            <p className="text-xs text-red-500">Nomor tidak valid. Contoh: 0855-9991-117 atau +62 855 9991 117.</p>
          )}
        </Field>
        <Field label="Nomor telepon (opsional)">
          <input
            type="text"
            value={value.phone}
            onChange={(e) => set("phone", e.target.value)}
            className="sc-input"
            placeholder="Kosongkan = sama dengan WhatsApp"
          />
          {phoneInvalid ? <p className="text-xs text-red-500">Nomor tidak valid.</p> : null}
        </Field>
        <Field label="Email">
          <input
            type="email"
            value={value.email}
            onChange={(e) => set("email", e.target.value)}
            className="sc-input"
            placeholder="pisaupedia@gmail.com"
          />
        </Field>
        <Field label="Jam buka">
          <input
            type="text"
            value={value.hours}
            onChange={(e) => set("hours", e.target.value)}
            className="sc-input"
            placeholder="Senin - Sabtu, 09:00 - 17:00 WIB"
          />
        </Field>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sales world map                                                    */
/* ------------------------------------------------------------------ */

function SalesMapForm({ value, onChange }: { value: SalesMapSetting; onChange: (v: SalesMapSetting) => void }) {
  const locations = value.locations ?? [];
  const points = toSalesMapPoints({ locations });

  function patchRow(idx: number, patch: Partial<SalesMapLocation>) {
    onChange({ locations: locations.map((l, i) => (i === idx ? { ...l, ...patch } : l)) });
  }
  function addRow() {
    onChange({ locations: [...locations, { ...emptySalesLocation }] });
  }
  function removeRow(idx: number) {
    onChange({ locations: locations.filter((_, i) => i !== idx) });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-gray-400">
        Tampil di beranda sebelum daftar produk: peta dunia dengan titik di setiap lokasi pembeli, garis dari workshop
        Bekasi. Bagian ini tersembunyi selama belum ada lokasi.
        Cukup ketik nama kota lalu pilih dari saran; negara dan koordinat terisi otomatis. Kalau kota tidak ada di
        daftar, pilih &quot;Isi koordinat manual&quot;.
      </p>

      <div className="flex flex-col gap-1">
        {locations.length === 0 ? <p className="text-sm italic text-gray-400">Belum ada lokasi.</p> : null}
        {locations.map((loc, idx) => (
          <SalesLocationRow
            key={idx}
            index={idx}
            loc={loc}
            onPatch={(patch) => patchRow(idx, patch)}
            onRemove={() => removeRow(idx)}
          />
        ))}
        <button
          type="button"
          onClick={addRow}
          className="mt-2 w-fit rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:border-emerald-400 hover:text-emerald-600"
        >
          + Tambah lokasi
        </button>
      </div>

      {points.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Pratinjau · {points.length} lokasi
          </span>
          <div className="rounded-lg border border-gray-100 bg-white p-4 text-gray-900">
            <WorldMapSvg points={points} label="Pratinjau peta penjualan" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ShippingCouriersForm({
  value,
  onChange,
}: {
  value: ShippingCouriersSetting;
  onChange: (v: ShippingCouriersSetting) => void;
}) {
  const picked = value.couriers ?? [];
  function toggle(code: string) {
    onChange({ ...value, couriers: picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code] });
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-gray-400">
        Centang kurir yang dipakai toko. Hanya kurir yang dicentang yang muncul sebagai pilihan ongkir saat checkout, dan
        pesanan dengan kurir yang tidak dicentang akan ditolak. Ongkirnya tetap dihitung otomatis. Belum pernah disimpan =
        8 kurir bawaan (JNE, SiCepat, J&amp;T, TIKI, POS, Ninja, IDE, SAP). Pembayaran di tempat (COD) tidak tersedia.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SHIPPING_COURIER_OPTIONS.map((c) => (
          <label
            key={c.code}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <input type="checkbox" checked={picked.includes(c.code)} onChange={() => toggle(c.code)} className="h-4 w-4 accent-emerald-600" />
            {c.name}
          </label>
        ))}
      </div>
      <p className="text-xs text-gray-400">{picked.length} kurir aktif.</p>
      <div className="flex flex-col gap-1 border-t border-gray-100 pt-4">
        <label className="text-xs font-semibold uppercase tracking-wider text-gray-500" htmlFor="packaging-grams">
          Berat kemasan per paket (gram)
        </label>
        <input
          id="packaging-grams"
          type="number"
          min={0}
          max={5000}
          step={10}
          value={value.packaging_grams ?? 250}
          onChange={(e) => onChange({ ...value, couriers: picked, packaging_grams: e.target.value === "" ? 0 : Number(e.target.value) })}
          className="sc-input w-40"
        />
        <p className="text-xs text-gray-400">
          Berat dus, bubble wrap, dan pembungkus. Ditambahkan ke berat pisau saat menghitung ongkir, karena kurir menagih
          berat paket yang sebenarnya. Bawaan 250 g. Berat minimum yang dikirim ke kurir tetap 1 kg.
        </p>
      </div>
    </div>
  );
}

function MarketplaceLinksForm({
  value,
  onChange,
}: {
  value: MarketplaceLinksSetting;
  onChange: (v: MarketplaceLinksSetting) => void;
}) {
  const links = value.links ?? [];

  function patchRow(idx: number, patch: Partial<MarketplaceLink>) {
    onChange({ links: links.map((l, i) => (i === idx ? { ...l, ...patch } : l)) });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-gray-400">
        Logo marketplace tampil berjejer di kanan bawah, di sebelah kiri tombol WhatsApp, sesuai urutan di bawah. Menekan
        logo membuka toko Anda. Logo otomatis muncul untuk nama Tokopedia dan Shopee; untuk marketplace lain (mis. Etsy) upload logonya di kolom Logo, kalau tidak tampil sebagai teks. Logo yang diupload menggantikan logo otomatis.
        Bagian ini tersembunyi selama belum ada link. Perubahan tampil di website paling lambat 1 menit setelah disimpan.
      </p>
      <datalist id="marketplace-suggestions">
        {MARKETPLACE_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div className="flex flex-col gap-2">
        {links.length === 0 ? <p className="text-sm italic text-gray-400">Belum ada link marketplace.</p> : null}
        {links.map((l, idx) => {
          const urlBad = !!l.url?.trim() && !isHttpUrl(l.url);
          return (
            <div key={idx} className="flex flex-col gap-1 border-b border-gray-100 pb-2 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40 shrink-0 sm:w-48">
                  <input
                    type="text"
                    list="marketplace-suggestions"
                    value={l.name}
                    onChange={(e) => patchRow(idx, { name: e.target.value })}
                    className="sc-input w-full !py-1 text-sm"
                    placeholder="Nama, mis. Tokopedia"
                    aria-label={`Nama marketplace baris ${idx + 1}`}
                  />
                </div>
                <div className="min-w-[14rem] flex-1">
                  <input
                    type="text"
                    value={l.url}
                    onChange={(e) => patchRow(idx, { url: e.target.value })}
                    className="sc-input w-full !py-1 text-sm"
                    placeholder="Link toko, mis. https://www.tokopedia.com/nama-toko"
                    aria-label={`Link marketplace baris ${idx + 1}`}
                  />
                </div>
                <LogoUploadInline value={l.logo ?? ""} onChange={(url) => patchRow(idx, { logo: url })} />
                <button
                  type="button"
                  onClick={() => onChange({ links: links.filter((_, i) => i !== idx) })}
                  className="shrink-0 rounded px-2 py-1 text-sm text-gray-400 hover:bg-red-50 hover:text-red-500"
                  aria-label={`Hapus baris ${idx + 1}`}
                >
                  ✕
                </button>
              </div>
              {urlBad ? <p className="text-xs text-red-500">Link harus diawali https://</p> : null}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => onChange({ links: [...links, { name: "", url: "" }] })}
          className="mt-1 w-fit rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:border-emerald-400 hover:text-emerald-600"
        >
          + Tambah marketplace
        </button>
      </div>
    </div>
  );
}

function SalesLocationRow({
  index,
  loc,
  onPatch,
  onRemove,
}: {
  index: number;
  loc: SalesMapLocation;
  onPatch: (patch: Partial<SalesMapLocation>) => void;
  onRemove: () => void;
}) {
  const ll = parseLatLng(loc.coords);
  const bad = !!loc.coords?.trim() && !ll;
  // Rows saved earlier with coordinates but no pick from the list open in manual mode.
  const [manual, setManual] = useState(false);
  const [open, setOpen] = useState(false);
  const [matches, setMatches] = useState<CityMatch[]>([]);
  const seq = useRef(0);

  function typeCity(text: string) {
    onPatch({ city: text });
    const mine = ++seq.current;
    void searchCities(text).then((m) => {
      if (mine === seq.current) setMatches(m);
    });
    setOpen(true);
  }

  function pick(m: CityMatch) {
    seq.current++;
    onPatch({ city: m.name, country: m.country, coords: m.coords });
    setMatches([]);
    setOpen(false);
    setManual(false);
  }

  const showNoMatch = open && loc.city.trim().length >= 2 && matches.length === 0 && !ll;

  return (
    <div className="border-b border-gray-100 py-1.5 last:border-b-0">
      <div className="flex items-center gap-2">
        <div className="relative w-44 shrink-0 sm:w-56">
          <input
            type="text"
            value={loc.city}
            onChange={(e) => typeCity(e.target.value)}
            onFocus={() => loc.city.trim().length >= 2 && typeCity(loc.city)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            className="sc-input w-full !py-1 text-sm"
            placeholder="Ketik nama kota"
            aria-label={`Kota baris ${index + 1}`}
            autoComplete="off"
          />
          {open && matches.length > 0 ? (
            <ul className="absolute left-0 top-full z-20 mt-1 max-h-60 w-72 overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
              {matches.map((m) => (
                <li key={`${m.name}-${m.coords}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(m)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-sm hover:bg-emerald-50"
                  >
                    <span>{m.name}</span>
                    <span className="text-xs text-gray-400">{m.country}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 truncate text-xs">
          {ll ? (
            <span className="text-emerald-700">{[loc.country, `${ll.lat}, ${ll.lng}`].filter(Boolean).join(" · ")}</span>
          ) : showNoMatch ? (
            <span className="text-amber-600">Kota tidak ada di daftar — isi koordinat manual.</span>
          ) : (
            <span className="text-gray-400">Pilih kota dari saran atau isi manual.</span>
          )}
        </div>

        {ll ? (
          <a
            href={`https://www.google.com/maps?q=${ll.lat},${ll.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded px-1.5 py-1 text-xs text-emerald-600 hover:bg-emerald-50"
            title="Cek di Google Maps"
          >
            Peta
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => setManual((m) => !m)}
          className={`shrink-0 rounded px-1.5 py-1 text-xs hover:bg-gray-100 ${manual ? "bg-gray-100 text-gray-700" : "text-gray-500"}`}
          title="Isi/ubah negara dan koordinat manual"
        >
          Manual
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="h-7 w-7 shrink-0 rounded text-gray-400 hover:bg-red-50 hover:text-red-500"
          title="Hapus lokasi"
        >
          ✕
        </button>
      </div>

      {manual ? (
        <div className="mt-1.5 grid gap-2 sm:grid-cols-[1fr_1.3fr]">
          <input
            type="text"
            value={loc.country}
            onChange={(e) => onPatch({ country: e.target.value })}
            className="sc-input self-start !py-1 text-sm"
            placeholder="Negara, mis. Argentina"
            aria-label={`Negara baris ${index + 1}`}
          />
          <div className="flex flex-col gap-1">
            <input
              type="text"
              value={loc.coords}
              onChange={(e) => onPatch({ coords: e.target.value })}
              className={`sc-input !py-1 text-sm ${bad ? "border-red-300" : ""}`}
              placeholder="Koordinat: -54.8019, -68.3030"
              aria-label={`Koordinat baris ${index + 1}`}
            />
            {bad ? <span className="text-xs text-red-500">Koordinat tidak dikenali.</span> : null}
            <span className="text-[11px] text-gray-400">
              Google Maps: klik kanan lokasi → klik angka koordinat paling atas → tempel di sini. Link berisi
              @lat,lng juga bisa.
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Homepage Instagram                                                 */
/* ------------------------------------------------------------------ */

function InstagramFeedForm({ value, onChange }: { value: InstagramFeedSetting; onChange: (v: InstagramFeedSetting) => void }) {
  const posts = Array.from({ length: INSTAGRAM_POST_SLOTS }, (_, i) => value.posts?.[i] ?? "");
  const account = value.account ?? "";
  const handle = getInstagramHandle(account);

  function setPost(idx: number, url: string) {
    onChange({ account, posts: posts.map((p, i) => (i === idx ? url : p)) });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-gray-400">
        Tampil di beranda di bawah Video YouTube: ajakan follow + 1 baris berisi 4 postingan (embed resmi Instagram).
        Kosongkan alamat akun untuk menyembunyikan bagian ini.
      </p>
      <Field label="Alamat akun Instagram">
        <input
          type="text"
          value={account}
          onChange={(e) => onChange({ account: e.target.value, posts })}
          className="sc-input max-w-md"
          placeholder="pisaupedia, @pisaupedia, atau https://instagram.com/pisaupedia"
        />
        {account.trim() && !handle ? (
          <p className="text-xs text-red-500">Alamat akun tidak dikenali.</p>
        ) : handle ? (
          <p className="text-xs text-gray-400">
            Tombol Follow mengarah ke{" "}
            <a href={instagramProfileUrl(handle)} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline">
              {instagramProfileUrl(handle)}
            </a>
          </p>
        ) : null}
      </Field>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {posts.map((post, idx) => {
          const invalid = !!post.trim() && !getInstagramEmbedUrl(post);
          return (
            <div key={idx} className="flex flex-col gap-3 rounded-lg border border-gray-100 p-4">
              <Field label={`Link postingan ${idx + 1}`}>
                <input
                  type="text"
                  value={post}
                  onChange={(e) => setPost(idx, e.target.value)}
                  className="sc-input"
                  placeholder="https://www.instagram.com/p/..."
                />
              </Field>
              {invalid ? (
                <p className="text-xs text-red-500">Bukan link postingan/reel Instagram.</p>
              ) : post.trim() ? (
                <InstagramEmbed url={post} title={`Preview postingan ${idx + 1}`} />
              ) : (
                <p className="text-xs text-gray-400">Salin dari Instagram: ⋯ pada postingan → Salin tautan.</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Featured Banner                                                   */
/* ------------------------------------------------------------------ */

function FeaturedBannerForm({ value, onChange }: { value: FeaturedBanner; onChange: (v: FeaturedBanner) => void }) {
  function updateBilingual(field: string, lang: "id" | "en", val: string) {
    const patch: Record<string, string> = { [`${field}_${lang}`]: val };
    if (lang === "id") patch[field] = val;
    onChange({ ...value, ...patch });
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <BilingualField
        label="Badge"
        valueId={value.badge_id || value.badge || ""}
        valueEn={value.badge_en || ""}
        onChangeId={(v) => updateBilingual("badge", "id", v)}
        onChangeEn={(v) => updateBilingual("badge", "en", v)}
      />
      <BilingualField
        label="Judul"
        valueId={value.title_id || value.title || ""}
        valueEn={value.title_en || ""}
        onChangeId={(v) => updateBilingual("title", "id", v)}
        onChangeEn={(v) => updateBilingual("title", "en", v)}
      />
      <BilingualField
        label="Deskripsi"
        valueId={value.description_id || value.description || ""}
        valueEn={value.description_en || ""}
        onChangeId={(v) => updateBilingual("description", "id", v)}
        onChangeEn={(v) => updateBilingual("description", "en", v)}
        full
        multiline
      />
      <BilingualField
        label="Teks CTA"
        valueId={value.cta_id || value.cta || ""}
        valueEn={value.cta_en || ""}
        onChangeId={(v) => updateBilingual("cta", "id", v)}
        onChangeEn={(v) => updateBilingual("cta", "en", v)}
      />
      <Field label="Gambar" full>
        <ImageUploadField label="Gambar" value={value.image} onUploaded={(url) => onChange({ ...value, image: url })} />
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Exchange Rate Override                                             */
/* ------------------------------------------------------------------ */

function ExchangeRateForm({ value, onChange }: { value: ExchangeRateOverride; onChange: (v: ExchangeRateOverride) => void }) {
  const rate = value.usd_to_idr || 0;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-gray-500">
        Secara default, kurs USD ke IDR diambil otomatis dari internet dan diperbarui berkala.
        Pilih &ldquo;Manual&rdquo; untuk menentukan sendiri berapa Rupiah per 1 Dolar — semua harga
        produk yang ditampilkan dalam USD akan dihitung ulang pakai angka ini.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className={`flex flex-1 cursor-pointer items-start gap-3 rounded-lg border p-4 ${value.mode === "auto" ? "border-emerald-400 bg-emerald-50/50" : "border-gray-200"}`}>
          <input
            type="radio"
            name="exchange-rate-mode"
            checked={value.mode === "auto"}
            onChange={() => onChange({ ...value, mode: "auto" })}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-semibold text-gray-700">Otomatis</span>
            <span className="block text-xs text-gray-500">Ikuti kurs pasar global (update tiap beberapa jam).</span>
          </span>
        </label>
        <label className={`flex flex-1 cursor-pointer items-start gap-3 rounded-lg border p-4 ${value.mode === "manual" ? "border-emerald-400 bg-emerald-50/50" : "border-gray-200"}`}>
          <input
            type="radio"
            name="exchange-rate-mode"
            checked={value.mode === "manual"}
            onChange={() => onChange({ ...value, mode: "manual" })}
            className="mt-1"
          />
          <span>
            <span className="block text-sm font-semibold text-gray-700">Manual</span>
            <span className="block text-xs text-gray-500">Tentukan sendiri kursnya.</span>
          </span>
        </label>
      </div>

      {value.mode === "manual" && (
        <Field label="1 USD = Rp">
          <input
            type="number"
            min={1}
            step={1}
            value={rate || ""}
            onChange={(e) => onChange({ ...value, usd_to_idr: Number(e.target.value) })}
            placeholder="misal 15800"
            className="sc-input max-w-xs"
          />
          {rate > 0 && (
            <p className="mt-2 text-xs text-gray-500">
              Contoh: produk Rp 10.000 akan tampil sebagai{" "}
              <strong>${(10000 / rate).toFixed(2)}</strong> di mode USD.
            </p>
          )}
        </Field>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared components                                                  */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Partner logos                                                      */
/* ------------------------------------------------------------------ */

function PartnerLogosForm({ value, onChange }: { value: PartnerLogosSetting; onChange: (v: PartnerLogosSetting) => void }) {
  const partners = value.partners ?? [];

  function setPartners(next: PartnerLogo[]) {
    onChange({ ...value, partners: next });
  }
  function patch(idx: number, p: Partial<PartnerLogo>) {
    setPartners(partners.map((x, i) => (i === idx ? { ...x, ...p } : x)));
  }
  function move(idx: number, dir: -1 | 1) {
    const to = idx + dir;
    if (to < 0 || to >= partners.length) return;
    const next = [...partners];
    const [item] = next.splice(idx, 1);
    if (item) next.splice(to, 0, item);
    setPartners(next);
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-xs text-gray-400">
        Logo partner tampil berjejer di beranda, di bawah bagian keunggulan toko, sesuai urutan di bawah. Logo tampil
        abu-abu dan berwarna saat disorot. Link opsional: jika diisi, logo bisa diklik ke website partner. Bagian ini
        tersembunyi selama belum ada logo. Disarankan logo PNG/SVG berlatar transparan.
      </p>
      <BilingualField
        label="Judul bagian (kosong = Partner Kami / Our Partners)"
        valueId={value.title_id ?? ""}
        valueEn={value.title_en ?? ""}
        onChangeId={(v) => onChange({ ...value, title_id: v })}
        onChangeEn={(v) => onChange({ ...value, title_en: v })}
      />
      <div className="flex flex-col gap-3">
        {partners.length === 0 ? <p className="text-sm italic text-gray-400">Belum ada partner.</p> : null}
        {partners.map((p, idx) => {
          const urlBad = !!p.url?.trim() && !isPartnerUrl(p.url);
          return (
            <div key={idx} className="rounded-lg border border-gray-100 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Partner {idx + 1}</span>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Naikkan partner ${idx + 1}`}>↑</button>
                  <button type="button" disabled={idx === partners.length - 1} onClick={() => move(idx, 1)} className="rounded px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label={`Turunkan partner ${idx + 1}`}>↓</button>
                  <button type="button" onClick={() => setPartners(partners.filter((_, i) => i !== idx))} className="ml-2 text-xs text-red-500 hover:underline">Hapus</button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ImageUploadField label="Logo" value={p.logo} contain onUploaded={(url) => patch(idx, { logo: url })} />
                <div className="flex flex-col gap-3">
                  <Field label="Nama partner">
                    <input type="text" value={p.name} onChange={(e) => patch(idx, { name: e.target.value })} className="sc-input" placeholder="mis. Toko Bushcraft Jaya" />
                  </Field>
                  <Field label="Link website (opsional)">
                    <input type="text" value={p.url} onChange={(e) => patch(idx, { url: e.target.value })} className="sc-input" placeholder="https://..." />
                    {urlBad ? <p className="text-xs text-red-500">Link harus diawali https://</p> : null}
                  </Field>
                </div>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setPartners([...partners, { ...emptyPartner }])}
          className="w-fit rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:border-emerald-400 hover:text-emerald-600"
        >
          + Tambah partner
        </button>
      </div>
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={`flex flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">{label}</label>
      {children}
    </div>
  );
}

/** Small logo picker for a single table-like row (preview + upload/replace + remove). */
function LogoUploadInline({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      onChange(await uploadImage(file));
    } catch {
      alert("Gagal mengupload logo");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-white">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-7 w-7 object-contain" />
        ) : (
          <span className="text-[10px] text-gray-300">logo</span>
        )}
      </div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40"
      >
        {uploading ? "Mengupload..." : value ? "Ganti logo" : "Upload logo"}
      </button>
      {value ? (
        <button type="button" onClick={() => onChange("")} className="text-xs text-gray-400 hover:text-red-500">
          Hapus
        </button>
      ) : null}
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
    </div>
  );
}

function ImageUploadField({
  label,
  value,
  onUploaded,
  contain,
}: {
  label: string;
  value: string;
  onUploaded: (url: string) => void;
  /** Show the whole image (logos) instead of a cropped square. */
  contain?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      onUploaded(url);
    } catch {
      alert("Gagal mengupload gambar");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className={`h-16 rounded-lg border border-gray-100 ${contain ? "w-28 bg-gray-50 object-contain p-1" : "w-16 object-cover"}`} />
        )}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40"
        >
          {uploading ? "Mengupload..." : value ? "Ganti Gambar" : "Upload Gambar"}
        </button>
        <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
      </div>
    </Field>
  );
}

function GlobalStyles() {
  return (
    <style jsx global>{`
      .sc-input {
        width: 100%;
        border: 1px solid #e5e7eb;
        border-radius: 0.5rem;
        padding: 0.5rem 0.75rem;
        font-size: 0.875rem;
        color: #374151;
        outline: none;
        transition: border-color 0.15s;
      }
      .sc-input:focus {
        border-color: #10b981;
        box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.1);
      }
    `}</style>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`text-gray-400 transition-transform ${open ? "rotate-90" : ""}`}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
