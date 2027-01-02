"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { type DictionaryKey } from "@/shared/i18n/dictionaries";
import { Container } from "@/shared/ui/Container";
import { InstagramEmbed } from "@/shared/ui/InstagramEmbed";
import { PlaceholderImage } from "@/shared/ui/PlaceholderImage";
import { plainFirstParagraph, RichText } from "@/shared/ui/RichText";
import { SectionHeading } from "@/shared/ui/SectionHeading";
import { TiktokEmbed } from "@/shared/ui/TiktokEmbed";
import { YoutubeEmbed } from "@/shared/ui/YoutubeEmbed";

import {
  type Product,
  ProductGrid,
  RatingStars,
} from "@/entities/product";
import { type Review, ReviewCard } from "@/entities/review";
import { useStoreContact, whatsappLink } from "@/entities/store-contact";

import { AddToCart } from "@/features/add-to-cart";
import { CurrencySwitch, LocaleLink, useLocaleCurrency } from "@/features/locale-currency";

interface ProductDetailProps {
  product: Product;
  related: Product[];
  reviews?: Review[];
  /** Set when the product is also listed (active) on Tokopedia; url = the shop link, if configured. */
  tokopedia?: { url: string | null } | null;
}

const ANGLE_ENTRIES: { key: "front" | "back" | "side" | "top"; label: DictionaryKey }[] = [
  { key: "front", label: "photo_front" },
  { key: "back", label: "photo_back" },
  { key: "side", label: "photo_side" },
  { key: "top", label: "photo_top" },
];

// Shown when a product has no admin-provided care notes — general guidance
// valid for any kitchen knife, not specific to one product.
const DEFAULT_CARE_TIPS_ID = [
  "Cuci tangan dengan air hangat dan sabun segera setelah dipakai — jangan direndam, dan jangan dicuci di mesin cuci piring.",
  "Keringkan segera dengan lap bersih sebelum disimpan untuk mencegah karat, terutama untuk pisau baja karbon.",
  "Simpan di knife block, magnetic strip, atau sarung pisau — hindari menyimpan lepas di laci bersama alat lain.",
  "Gunakan talenan kayu atau plastik yang lunak — hindari talenan kaca atau keramik yang bisa menumpulkan mata pisau.",
  "Asah secara berkala dengan whetstone atau honing rod untuk menjaga ketajaman mata pisau.",
];

const DEFAULT_CARE_TIPS_EN = [
  "Wash by hand with warm water and soap right after use. Do not soak the knife or put it in the dishwasher.",
  "Dry it straight away with a clean cloth before storing to prevent rust, especially on carbon steel.",
  "Store it in a knife block, on a magnetic strip or in a sheath, not loose in a drawer with other tools.",
  "Cut on wood or soft plastic. Glass and ceramic boards dull the edge.",
  "Sharpen regularly on a whetstone, or use a honing rod, to keep the edge keen.",
];

// Care notes have a single admin field, usually written in Indonesian. English
// pages show the general tips instead of Indonesian text.
const INDONESIAN_TEXT = /\b(cuci|mencuci|pisau|dengan|keringkan|jangan)\b/i;

export function ProductDetail({ product, related, reviews = [], tokopedia = null }: ProductDetailProps) {
  const { formatPrice, locale, t } = useLocaleCurrency();
  const description = (locale === "en" && product.descriptionEn) ? product.descriptionEn : product.description;
  const careInstructions =
    locale === "en" && INDONESIAN_TEXT.test(product.careInstructions ?? "")
      ? undefined
      : product.careInstructions;
  const careTips = locale === "en" ? DEFAULT_CARE_TIPS_EN : DEFAULT_CARE_TIPS_ID;
  const galleryLabels =
    product.galleryLabels ?? [product.category, "Detail", "In use"];

  // The listing thumbnail (product.image) always leads the gallery, so it is
  // what shows when the product is opened and stays selectable after the
  // visitor looks at another angle.
  const galleryItems: { key: string; label: string; url: string }[] = [
    ...(product.image ? [{ key: "main", label: t("photo_main"), url: product.image }] : []),
    ...ANGLE_ENTRIES.flatMap(({ key, label }) => {
      const url = product.angleImages?.[key];
      return url && url !== product.image ? [{ key, label: t(label), url }] : [];
    }),
  ];
  const hasGallery = galleryItems.length > 1;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"description" | "specification" | "care">(
    "description",
  );

  // Defaults to the same photo shown on the listing page (product.image);
  // picking an angle below swaps the preview, same as before deselecting it.
  const selectedItem = galleryItems.find((item) => item.key === selectedKey) ?? galleryItems[0];
  const mainImage = selectedItem?.url;

  const tabs: { key: typeof activeTab; label: string }[] = [
    { key: "description", label: "Description" },
    ...(product.specs?.length ? [{ key: "specification" as const, label: "Specification" }] : []),
    ...(product.careInstructions ? [{ key: "care" as const, label: "Knife Care" }] : []),
  ];

  return (
    <article className="py-10">
      <Container className="flex flex-col gap-16">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <LocaleLink href="/" className="hover:text-foreground">
            Home
          </LocaleLink>
          <ChevronRight size={12} />
          <LocaleLink
            href="/collections/knives"
            className="hover:text-foreground"
          >
            Japanese Knives
          </LocaleLink>
          <ChevronRight size={12} />
          <span className="text-foreground">{product.name}</span>
        </nav>

        {/* Galeri + Info */}
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            {mainImage ? (
              // Photos fill the 15:8 frame (object-cover) so every product
              // looks the same size regardless of the uploaded photo's ratio.
              <div className="aspect-[15/8] w-full overflow-hidden bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mainImage}
                  alt={selectedItem && selectedItem.key !== "main" ? `${product.name} — ${selectedItem.label}` : product.name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <PlaceholderImage label={galleryLabels[0]} ratio="video" />
            )}

            {hasGallery ? (
              <div className="grid grid-cols-5 gap-3">
                {galleryItems.map(({ key, label, url }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedKey(key)}
                    aria-label={`${t("photo_view")} ${label}`}
                    aria-pressed={selectedItem?.key === key}
                    className={`relative aspect-[15/8] w-full overflow-hidden border bg-muted transition-colors ${
                      selectedItem?.key === key ? "border-foreground" : "border-transparent hover:border-border"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-6 lg:pl-6">
            <div className="flex flex-col gap-3">
              <span className="font-accent text-base italic text-copper">
                {product.category}
              </span>
              <h1 className="font-display text-3xl font-semibold tracking-tightest sm:text-4xl">
                {product.name}
              </h1>

              {product.reviewCount > 0 ? (
                <RatingStars
                  rating={product.rating}
                  reviewCount={product.reviewCount}
                />
              ) : (
                <span className="text-xs text-muted-foreground">
                  No reviews yet
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-2xl font-semibold">
                {formatPrice(product.price, product.currency)}
              </span>
              {product.compareAtPrice ? (
                <span className="text-lg text-muted-foreground line-through">
                  {formatPrice(product.compareAtPrice, product.currency)}
                </span>
              ) : null}
              <CurrencySwitch className="ml-auto" />
            </div>
            <PaypalNote productName={product.name} />

            {description ? (
              <p className="text-muted-foreground">{plainFirstParagraph(description)}</p>
            ) : null}

            <AddToCart product={product} />

            {tokopedia ? <TokopediaNote url={tokopedia.url} /> : null}

            {product.highlights?.length ? (
              <ul className="flex flex-col gap-2 border-t border-border pt-6">
                {product.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-foreground/90"
                  >
                    <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-copper" />
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        {/* Description / Specification / Knife Care */}
        <section className="flex flex-col gap-8">
          <div className="flex gap-8 border-b border-border">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`-mb-px border-b-2 pb-3 text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "description" ? (
            <div className="flex flex-col gap-6">
              {description ? (
                <RichText text={description} className="max-w-3xl" />
              ) : (
                <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {t("product_no_description")}
                </p>
              )}
              {/* YouTube (16:9), TikTok and Instagram Reels (9:16) sit side by side on wide screens. */}
              <div className="flex flex-col flex-wrap gap-6 sm:flex-row sm:items-start">
                {product.youtubeUrl ? (
                  <YoutubeEmbed url={product.youtubeUrl} title={`Video ${product.name}`} className="sm:min-w-[320px] sm:flex-1" />
                ) : null}
                <TiktokEmbed url={product.tiktokUrl} title={`TikTok ${product.name}`} className="sm:w-[260px] sm:flex-none" />
                {product.instagramUrl ? (
                  <InstagramEmbed
                    url={product.instagramUrl}
                    title={`Instagram ${product.name}`}
                    className="max-w-[326px] sm:w-[280px] sm:flex-none"
                    fallbackLabel={locale === "en" ? "View on Instagram" : "Lihat di Instagram"}
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {activeTab === "specification" ? (
            product.specs?.length ? (
              <dl className="max-w-3xl divide-y divide-border border-y border-border">
                {product.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="grid grid-cols-2 gap-4 py-3 text-sm"
                  >
                    <dt className="text-muted-foreground">{spec.label}</dt>
                    <dd className="text-foreground">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {t("product_no_specs")}
              </p>
            )
          ) : null}

          {activeTab === "care" ? (
            careInstructions ? (
              <RichText text={careInstructions} className="max-w-3xl" />
            ) : (
              <ul className="flex max-w-3xl flex-col gap-2.5">
                {careTips.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
                  >
                    <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-copper" />
                    {tip}
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </section>

        {/* Reviews */}
        {product.reviewCount > 0 ? (
          <section className="flex flex-col gap-8">
            <SectionHeading eyebrow="What customers say" title="Reviews" />
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, 3).map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
            </div>
          </section>
        ) : null}

        {/* Produk terkait */}
        {related.length > 0 ? (
          <section className="flex flex-col gap-8">
            <SectionHeading title="You may also like" />
            <ProductGrid products={related} />
          </section>
        ) : null}
      </Container>
    </article>
  );
}

function TokopediaNote({ url }: { url: string | null }) {
  const { t } = useLocaleCurrency();
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marketplaces/tokopedia.png" alt="" width={20} height={20} className="h-5 w-5" />
      <span>
        {t("product_also_on")} <span className="font-medium text-foreground">Tokopedia</span>
      </span>
    </>
  );
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {body}
      <span aria-hidden="true">↗</span>
    </a>
  ) : (
    <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">{body}</p>
  );
}

/** One-line hint under the price while USD is selected; the checkout charges in IDR. */
function PaypalNote({ productName }: { productName: string }) {
  const { currency, t, locale } = useLocaleCurrency();
  const contact = useStoreContact();
  if (currency !== "USD") return null;
  return (
    <p className="-mt-2 text-sm text-muted-foreground">
      {t("paypal_short")}{" "}
      <a
        href={whatsappLink(
          contact,
          locale === "id"
            ? `Halo Pisaupedia, saya ingin membeli ${productName} dan membayar dalam USD lewat PayPal.`
            : `Hello Pisaupedia, I'd like to buy the ${productName} and pay in USD via PayPal.`,
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-accent hover:underline"
      >
        {t("paypal_cta")}
      </a>
    </p>
  );
}
