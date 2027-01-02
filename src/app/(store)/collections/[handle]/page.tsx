import { type Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { fetchApiOrNull } from "@/shared/api/server-fetch";

import { type ProductApiItem } from "@/entities/product/api/product.api";
import { KNIFE_TYPE_SLUGS } from "@/entities/product/model/knife-types";
import { type Product } from "@/entities/product/model/product.types";

import { CollectionListing } from "@/widgets/collection-listing";

interface CollectionPageProps {
  params: { handle: string };
}

interface CategoryApiItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
}

// "knives", "sharpening", and "accessories" are storefront-level groupings
// used in nav/footer/hero links — they don't map 1:1 to a single category
// row. Sharpening has no product category at all (it's a service, handled by
// /pages/sharpening-repairs), "accessories" aggregates every accessory
// category (cutting boards, bags, scissors, peelers, chopsticks), and
// "knives" aggregates every knife-type category (KNIFE_TYPE_SLUGS).
const ACCESSORY_SLUGS = [
  "cutting-boards",
  "knife-bags",
  "scissors",
  "peelers",
  "chopsticks",
];
const SHARPENING_REDIRECT = "/pages/sharpening-repairs";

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
const BADGE_VIEWS: Record<string, { title: string; description: string; badge: string }> = {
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

async function getProductsInCategories(slugs: readonly string[]): Promise<ProductApiItem[]> {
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
const canonicalFor = (slug: string): Metadata["alternates"] => ({
  canonical: `/collections/${encodeURIComponent(slug)}`,
});

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  if (params.handle === "sharpening") return { title: "Sharpening & Repairs — Pisau Pedia" };
  if (params.handle === "knives") {
    return {
      title: "Pisau Bergaya Jepang — Pisau Pedia",
      description: "Semua tipe pisau dapur Jepang buatan Pisau Pedia — Gyuto, K-Tip Gyuto, Slicer, Petty, Deba, Bunka, Yanagiba, Honesuki, Kiritsuke, dan lainnya.",
      alternates: canonicalFor("knives"),
    };
  }
  if (params.handle === "accessories") {
    return {
      title: "Kitchen Accessories — Pisau Pedia",
      description: "Cutting boards, knife care, and kitchen tools that earn their keep.",
      alternates: canonicalFor("accessories"),
    };
  }
  const collection = await getCollection(params.handle);
  if (collection) {
    return {
      title: `${collection.name} — Pisau Pedia`,
      description: collection.description,
      alternates: canonicalFor(collection.slug),
    };
  }
  const badgeView = BADGE_VIEWS[params.handle];
  if (badgeView) {
    return {
      title: `${badgeView.title} — Pisau Pedia`,
      description: badgeView.description,
      alternates: canonicalFor(params.handle),
    };
  }
  if (params.handle === "sale") {
    return {
      title: "On Sale — Pisau Pedia",
      description: "Selected knives and accessories at a reduced price, while stock lasts.",
      alternates: canonicalFor("sale"),
    };
  }
  if (params.handle === "bestsellers") {
    return {
      title: "Bestsellers — Pisau Pedia",
      description: "Our most-loved knives and accessories, ranked by customer rating.",
      alternates: canonicalFor("bestsellers"),
    };
  }

  const category = await getCategory(resolveCategorySlug(params.handle));
  if (!category) return { title: "Collection not found" };
  return {
    title: `${category.name} — Pisau Pedia`,
    description: category.description,
    alternates: canonicalFor(category.slug),
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  if (params.handle === "sharpening") redirect(SHARPENING_REDIRECT);

  if (params.handle === "knives") {
    const products = await getProductsInCategories(KNIFE_TYPE_SLUGS);
    return (
      <CollectionListing
        title="Japanese Knives"
        description="Semua tipe pisau dapur Jepang — Gyuto, K-Tip Gyuto, Slicer, Deba, Bunka, Yanagiba, Honesuki, Kiritsuke, dan lainnya."
        products={products.map(toProduct)}
      />
    );
  }

  if (params.handle === "accessories") {
    const products = await getProductsInCategories(ACCESSORY_SLUGS);
    return (
      <CollectionListing
        title="Kitchen Accessories"
        description="Cutting boards, knife care, and kitchen tools that earn their keep."
        products={products.map(toProduct)}
      />
    );
  }

  const collectionData = await getCollection(params.handle);
  if (collectionData) {
    const slugs = collectionData.categories.map((c) => c.slug);
    const products = await getProductsInCategories(slugs);
    return (
      <CollectionListing
        title={collectionData.name}
        description={collectionData.description}
        products={products.map(toProduct)}
      />
    );
  }

  const badgeView = BADGE_VIEWS[params.handle];
  if (badgeView) {
    const products = (await getAllProducts()).filter((p) => p.badge === badgeView.badge);
    return (
      <CollectionListing
        title={badgeView.title}
        description={badgeView.description}
        products={products.map(toProduct)}
      />
    );
  }

  if (params.handle === "sale") {
    const products = (await getAllProducts())
      .filter((p) => p.compare_at_price && p.compare_at_price > p.price);
    return (
      <CollectionListing
        title="On Sale"
        description="Selected knives and accessories at a reduced price, while stock lasts."
        products={products.map(toProduct)}
      />
    );
  }

  if (params.handle === "bestsellers") {
    const data = await fetchApiOrNull("/products?per_page=50&sort=bestseller");
    const products = (data ?? []) as ProductApiItem[];
    return (
      <CollectionListing
        title="Bestsellers"
        description="Produk terlaris berdasarkan jumlah penjualan."
        products={products.map(toProduct)}
      />
    );
  }

  const slug = resolveCategorySlug(params.handle);
  const category = await getCategory(slug);
  if (!category) notFound();

  const products = await getProductsInCategory(slug);

  return (
    <CollectionListing
      title={category.name}
      description={category.description}
      products={products.map(toProduct)}
    />
  );
}
