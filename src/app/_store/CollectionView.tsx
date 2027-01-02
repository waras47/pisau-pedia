import { type Metadata } from "next";
import { notFound } from "next/navigation";

import { fetchApiOrNull } from "@/shared/api/server-fetch";
import { siteConfig } from "@/shared/config/site.config";
import { type Locale } from "@/shared/i18n/dictionaries";
import { localeAlternates } from "@/shared/i18n/locale-alternates";

import { type ProductApiItem } from "@/entities/product/api/product.api";
import { KNIFE_TYPE_SLUGS } from "@/entities/product/model/knife-types";
import { type Product } from "@/entities/product/model/product.types";

import { CollectionListing } from "@/widgets/collection-listing";

import { englishCollectionText } from "./collection-text.en";

interface CategoryApiItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
}

// "knives", "sharpening", and "accessories" are storefront-level groupings
// used in nav/footer/hero links — they don't map 1:1 to a single category
// row. Sharpening has no product category at all (next.config.mjs redirects
// /collections/sharpening), "accessories" aggregates every accessory
// category (cutting boards, bags, scissors, peelers, chopsticks), and
// "knives" aggregates every knife-type category (KNIFE_TYPE_SLUGS).
const ACCESSORY_SLUGS = [
  "cutting-boards",
  "knife-bags",
  "scissors",
  "peelers",
  "chopsticks",
];

// "By Usage" nav links (Multi-Purpose / Vegetable / Slicing) don't have their
// own DB category — a product only belongs to one category, so re-tagging
// e.g. Santoku knives as "multi-purpose" would remove them from the "By
// Type" nav that already works. Instead these aggregate over the existing
// shape categories that fit the usage, same pattern as KNIFE_TYPE_SLUGS.
interface CollectionApiItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  categories: { id: string; slug: string }[];
}

async function getCollection(slug: string): Promise<CollectionApiItem | null> {
  return (await fetchApiOrNull(`/collections/${slug}`)) as CollectionApiItem | null;
}

// "Bestsellers" / "New Arrivals" / "On Sale" aren't categories either — they
// read off existing product data (rating for bestsellers, the `badge` field
// for new arrivals, compare_at_price for sale) rather than a `category_id`.
const BADGE_VIEWS: Record<string, { title: string; description: string; badge: string }> =
  {
    "new-arrivals": {
      title: "New Arrivals",
      description: "The latest additions to the catalog.",
      badge: "new",
    },
  };

function resolveCategorySlug(handle: string): string {
  return handle === "accessories" ? "aksesoris" : handle;
}

async function getCategory(slug: string): Promise<CategoryApiItem | null> {
  return (await fetchApiOrNull(`/categories/${slug}`)) as CategoryApiItem | null;
}

async function getProductsInCategory(slug: string): Promise<ProductApiItem[]> {
  const data = await fetchApiOrNull(`/products?category=${slug}&per_page=50`);
  return (data ?? []) as ProductApiItem[];
}

async function getProductsInCategories(
  slugs: readonly string[],
): Promise<ProductApiItem[]> {
  const results = await Promise.all(slugs.map((slug) => getProductsInCategory(slug)));
  return results.flat();
}

async function getAllProducts(): Promise<ProductApiItem[]> {
  return ((await fetchApiOrNull("/products?per_page=50")) ?? []) as ProductApiItem[];
}

function toProduct(p: ProductApiItem): Product {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category ?? "",
    price: p.price,
    compareAtPrice: p.compare_at_price,
    currency: p.currency,
    rating: p.rating,
    reviewCount: p.review_count,
    maker: p.maker,
    badge: p.badge as Product["badge"],
    stock: p.stock,
    image: p.image,
    specs: p.specs,
  };
}

// The listing's own slug, not the requested one: the API ignores letter case,
// so /collections/Gyuto and /collections/gyuto show the same page.
const pathFor = (slug: string) => `/collections/${encodeURIComponent(slug)}`;

interface ListingMeta {
  slug: string;
  title: string;
  description?: string;
}

/** Slug, title and description of a listing in Indonesian; null when it does not exist. */
async function getListingMeta(handle: string): Promise<ListingMeta | null> {
  if (handle === "knives") {
    return {
      title: "Pisau Bergaya Jepang",
      description:
        "Semua tipe pisau dapur Jepang buatan Pisau Pedia — Gyuto, K-Tip Gyuto, Slicer, Petty, Deba, Bunka, Yanagiba, Honesuki, Kiritsuke, dan lainnya.",
      slug: "knives",
    };
  }
  if (handle === "accessories") {
    return {
      title: "Kitchen Accessories",
      description: "Cutting boards, knife care, and kitchen tools that earn their keep.",
      slug: "accessories",
    };
  }
  const collection = await getCollection(handle);
  if (collection) {
    return {
      title: collection.name,
      description: collection.description,
      slug: collection.slug,
    };
  }
  const badgeView = BADGE_VIEWS[handle];
  if (badgeView) {
    return {
      title: badgeView.title,
      description: badgeView.description,
      slug: handle,
    };
  }
  if (handle === "sale") {
    return {
      title: "On Sale",
      description:
        "Selected knives and accessories at a reduced price, while stock lasts.",
      slug: "sale",
    };
  }
  if (handle === "bestsellers") {
    return {
      title: "Bestsellers",
      description: "Our most-loved knives and accessories, ranked by customer rating.",
      slug: "bestsellers",
    };
  }

  const category = await getCategory(resolveCategorySlug(handle));
  if (!category) return null;
  return {
    title: category.name,
    description: category.description,
    slug: category.slug,
  };
}

export async function collectionMetadata(
  handle: string,
  locale: Locale,
): Promise<Metadata> {
  const meta = await getListingMeta(handle);
  if (!meta) return { title: "Collection not found" };
  const alternates = localeAlternates(pathFor(meta.slug), locale);
  if (locale === "id") {
    return {
      title: `${meta.title} — ${siteConfig.name}`,
      description: meta.description,
      ...alternates,
    };
  }

  const text = englishCollectionText(meta.slug, meta.title);
  const title = `${text.title} — ${siteConfig.name}`;
  const description =
    text.description ??
    `${text.title} from ${siteConfig.name}, Indonesia. Prices in USD.`;
  return {
    title,
    description,
    ...alternates,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "en_US",
      siteName: siteConfig.name,
    },
  };
}

interface Listing {
  title: string;
  description?: string;
  products: ProductApiItem[];
}

/** Heading and products of a listing in Indonesian; null when it does not exist. */
async function getListing(handle: string): Promise<Listing | null> {
  if (handle === "knives") {
    const products = await getProductsInCategories(KNIFE_TYPE_SLUGS);
    return {
      title: "Japanese Knives",
      description:
        "Semua tipe pisau dapur Jepang — Gyuto, K-Tip Gyuto, Slicer, Deba, Bunka, Yanagiba, Honesuki, Kiritsuke, dan lainnya.",
      products,
    };
  }

  if (handle === "accessories") {
    const products = await getProductsInCategories(ACCESSORY_SLUGS);
    return {
      title: "Kitchen Accessories",
      description: "Cutting boards, knife care, and kitchen tools that earn their keep.",
      products,
    };
  }

  const collectionData = await getCollection(handle);
  if (collectionData) {
    const slugs = collectionData.categories.map((c) => c.slug);
    const products = await getProductsInCategories(slugs);
    return {
      title: collectionData.name,
      description: collectionData.description,
      products,
    };
  }

  const badgeView = BADGE_VIEWS[handle];
  if (badgeView) {
    const products = (await getAllProducts()).filter((p) => p.badge === badgeView.badge);
    return { title: badgeView.title, description: badgeView.description, products };
  }

  if (handle === "sale") {
    const products = (await getAllProducts()).filter(
      (p) => p.compare_at_price && p.compare_at_price > p.price,
    );
    return {
      title: "On Sale",
      description:
        "Selected knives and accessories at a reduced price, while stock lasts.",
      products,
    };
  }

  if (handle === "bestsellers") {
    const data = await fetchApiOrNull("/products?per_page=50&sort=bestseller");
    const products = (data ?? []) as ProductApiItem[];
    return {
      title: "Bestsellers",
      description: "Produk terlaris berdasarkan jumlah penjualan.",
      products,
    };
  }

  const slug = resolveCategorySlug(handle);
  const category = await getCategory(slug);
  if (!category) return null;

  const products = await getProductsInCategory(slug);

  return { title: category.name, description: category.description, products };
}

export async function CollectionView({
  handle,
  locale,
}: {
  handle: string;
  locale: Locale;
}) {
  const listing = await getListing(handle);
  if (!listing) notFound();

  const text = locale === "en" ? englishCollectionText(handle, listing.title) : listing;
  return (
    <CollectionListing
      title={text.title}
      description={text.description}
      products={listing.products.map(toProduct)}
    />
  );
}
