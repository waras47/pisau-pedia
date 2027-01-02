import { type Metadata } from "next";
import { notFound } from "next/navigation";

import { getExchangeRates } from "@/shared/api/get-exchange-rates";
import { fetchApiOrNull } from "@/shared/api/server-fetch";
import { env } from "@/shared/config/env";
import { siteConfig } from "@/shared/config/site.config";
import { type Locale } from "@/shared/i18n/dictionaries";
import { localeAlternates } from "@/shared/i18n/locale-alternates";
import { toLocalePath } from "@/shared/i18n/locale-path";
import {
  convertAmount,
  type ExchangeRates,
  localeToCurrency,
} from "@/shared/lib/currency";
import { metaDescription } from "@/shared/lib/meta-description";

import {
  getProductBySlug as getStaticProductBySlug,
  getRelatedProducts as getStaticRelatedProducts,
} from "@/entities/product";
import {
  type ProductApiDetail,
  type ProductApiItem,
} from "@/entities/product/api/product.api";
import { type Product } from "@/entities/product/model/product.types";
import { type Review } from "@/entities/review";
import { getTokopediaStatus } from "@/entities/tokopedia-status/api/get-tokopedia-status";
import { tokopediaListing } from "@/entities/tokopedia-status/model/tokopedia-status";

import { TrackViewContent } from "@/features/meta-pixel";

import { getMarketplaceLinks } from "@/widgets/marketplace-button";
import { ProductDetail } from "@/widgets/product-detail";

// Products created in the admin panel live in the real backend, not the
// static demo catalog below — this tries the API first (so admin data,
// including the 4-angle photos, actually shows up) and only falls back to
// the static catalog for the original demo/configurator products that were
// never migrated to the database.
async function getApiProduct(slug: string): Promise<ProductApiDetail | null> {
  return (await fetchApiOrNull(`/products/${slug}`)) as ProductApiDetail | null;
}

async function getApiReviews(slug: string): Promise<Review[]> {
  try {
    const res = await fetch(
      `${env.apiBaseUrl}/reviews?product_slug=${encodeURIComponent(slug)}&scope=product&per_page=50`,
      { cache: "no-store" },
    );
    if (!res.ok) return [];
    const json = await res.json();
    const items = (json.data ?? []) as Array<{
      id: string;
      customer_name: string;
      rating: number;
      content: string;
      photos?: string[];
      created_at: string;
    }>;
    return items.map((r) => ({
      id: r.id,
      author: r.customer_name,
      rating: r.rating,
      content: r.content,
      photos: r.photos,
      date: r.created_at,
    }));
  } catch {
    return [];
  }
}

async function getApiRelated(category: string, slug: string): Promise<Product[]> {
  if (!category) return [];
  const res = await fetch(`${env.apiBaseUrl}/products?per_page=50`, {
    cache: "no-store",
  });
  if (!res.ok) return [];
  const json = await res.json();
  const items = (json.data as ProductApiItem[]) ?? [];
  return items
    .filter((p) => p.category === category && p.slug !== slug)
    .slice(0, 4)
    .map(toProduct);
}

function toProduct(p: ProductApiItem | ProductApiDetail): Product {
  const detail = p as Partial<ProductApiDetail>;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    category: p.category ?? "",
    price: p.price,
    compareAtPrice: p.compare_at_price,
    currency: p.currency,
    rating: p.rating,
    reviewCount: p.review_count,
    maker: p.maker,
    badge: p.badge as Product["badge"],
    stock: p.stock,
    weight: p.weight,
    image: p.image ?? detail.images?.[0],
    description: detail.description,
    descriptionEn: detail.description_en,
    careInstructions: detail.care_instructions,
    youtubeUrl: detail.youtube_url,
    tiktokUrl: detail.tiktok_url,
    instagramUrl: detail.instagram_url,
    specs: detail.specs,
    highlights: detail.highlights,
    angleImages: detail.angle_images,
  };
}

// generateStaticParams intentionally omitted — product data now comes from
// the admin-managed backend (see getApiProduct above), so this route is
// rendered on demand (ISR via `revalidate`) rather than pre-built from the
// static demo catalog, matching the pattern already used by
// /collections/[handle].
export async function productMetadata(slug: string, locale: Locale): Promise<Metadata> {
  const apiProduct = await getApiProduct(slug);
  const product = apiProduct ? toProduct(apiProduct) : getStaticProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const title = `${product.name} — Pisau Pedia`;
  const hasEnglish = Boolean(product.descriptionEn?.trim());
  const description =
    locale === "en" && product.descriptionEn
      ? metaDescription(product.descriptionEn)
      : (product.description ?? product.category);
  return {
    title,
    description,
    ...localeAlternates(
      `/products/${encodeURIComponent(product.slug)}`,
      locale,
      hasEnglish,
    ),
    // Without these, every product page fell back to the root layout's
    // generic homepage OG tags — links shared to WhatsApp/Facebook showed
    // "Pisau Dapur Berkualitas..." instead of the actual product.
    openGraph: {
      title,
      description,
      type: "website",
      ...(locale === "en" ? { locale: "en_US" } : {}),
      images: product.image ? [{ url: product.image }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: product.image ? [product.image] : undefined,
    },
  };
}

/**
 * "Also on Tokopedia" for a product whose SKU is listed and active there; links
 * to the shop from admin → Konten Website → Link Marketplace when one is set.
 */
async function getTokopediaAvailability(
  sku: string | undefined,
): Promise<{ url: string | null } | null> {
  if (!sku) return null;
  const [status, links] = await Promise.all([
    getTokopediaStatus(),
    getMarketplaceLinks(),
  ]);
  if (!tokopediaListing(status, sku)) return null;
  return { url: links.find((l) => /tokopedia/i.test(l.name))?.url ?? null };
}

interface ProductJsonLdProps {
  product: Product;
  locale: Locale;
  rates: ExchangeRates | null;
}

function ProductJsonLd({ product, locale, rates }: ProductJsonLdProps) {
  // Same currency and price the page shows; Google compares the two.
  const currency = localeToCurrency[locale];
  const converted =
    locale === "en"
      ? convertAmount(product.price, product.currency, currency, rates)
      : null;
  const description = (locale === "en" && product.descriptionEn) || product.description;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: description ?? product.category,
    image: product.image,
    sku: product.sku,
    brand: { "@type": "Brand", name: "Pisau Pedia" },
    // Powers the "Blade Length: 210mm · Blade Height: ..." spec line Google
    // shows in rich results — same data already entered in the admin panel.
    ...(product.specs?.length
      ? {
          additionalProperty: product.specs.map((s) => ({
            "@type": "PropertyValue",
            name: s.label,
            value: s.value,
          })),
        }
      : {}),
    ...(product.rating && product.reviewCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      url: `${siteConfig.siteUrl}${toLocalePath(`/products/${product.slug}`, locale)}`,
      priceCurrency: converted === null ? product.currency : currency,
      price: converted === null ? product.price : Number(converted.toFixed(2)),
      availability:
        product.badge === "sold-out"
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
    },
  };
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export async function ProductView({ slug, locale }: { slug: string; locale: Locale }) {
  const [apiProduct, rates] = await Promise.all([
    getApiProduct(slug),
    getExchangeRates(),
  ]);

  if (apiProduct) {
    const product = toProduct(apiProduct);
    const [related, reviews, tokopedia] = await Promise.all([
      getApiRelated(product.category, product.slug),
      getApiReviews(slug),
      getTokopediaAvailability(product.sku),
    ]);
    return (
      <>
        <ProductJsonLd product={product} locale={locale} rates={rates} />
        <TrackViewContent
          id={product.id}
          name={product.name}
          category={product.category}
          price={product.price}
          currency={product.currency}
        />
        <ProductDetail
          product={product}
          related={related}
          reviews={reviews}
          tokopedia={tokopedia}
        />
      </>
    );
  }

  const product = getStaticProductBySlug(slug);
  if (!product) notFound();

  const [related, reviews] = await Promise.all([
    Promise.resolve(getStaticRelatedProducts(product)),
    getApiReviews(slug),
  ]);
  return (
    <>
      <ProductJsonLd product={product} locale={locale} rates={rates} />
      <TrackViewContent
        id={product.id}
        name={product.name}
        category={product.category}
        price={product.price}
        currency={product.currency}
      />
      <ProductDetail product={product} related={related} reviews={reviews} />
    </>
  );
}
