import { productMetadata, ProductView } from "../../../_store/ProductView";

interface ProductPageProps {
  params: { slug: string };
}

export function generateMetadata({ params }: ProductPageProps) {
  return productMetadata(params.slug, "id");
}

export default function ProductPage({ params }: ProductPageProps) {
  return <ProductView slug={params.slug} locale="id" />;
}
