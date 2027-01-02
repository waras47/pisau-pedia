export {
  allProducts,
  getProductBySlug,
  getRelatedProducts,
} from "./lib/get-product";
export {
  compareFacetOptions,
  FACET_KEYS,
  type FacetKey,
  facetOptionLabel,
  type ProductFacets,
  productFacets,
} from "./model/knife-facets";
export { KNIFE_TYPE_SLUGS } from "./model/knife-types";
export {
  accessories,
  featuredProducts,
  japaneseKnives,
  monthlyPick,
  newArrivals,
} from "./model/product.data";
export {
  type Product,
  type ProductAngleImages,
  type ProductSpec,
} from "./model/product.types";
export { ProductCard } from "./ui/ProductCard";
export { ProductCarousel } from "./ui/ProductCarousel";
export { ProductGrid } from "./ui/ProductGrid";
export { RatingStars } from "./ui/RatingStars";
