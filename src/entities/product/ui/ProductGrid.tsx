import { type Product } from "@/entities/product/model/product.types";
import { ProductCard } from "@/entities/product/ui/ProductCard";

interface ProductGridProps {
  products: Product[];
  /** Overrides the grid column classes (e.g. 3 columns next to a filter sidebar). */
  columnsClassName?: string;
}

export function ProductGrid({
  products,
  columnsClassName = "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <p className="py-16 text-center text-muted-foreground">
        No products match your selection.
      </p>
    );
  }

  return (
    <div className={`grid gap-x-6 gap-y-10 ${columnsClassName}`}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
