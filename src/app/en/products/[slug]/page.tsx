import { productMetadata, ProductView } from "../../../_store/ProductView";

interface ProductPageProps {
  params: { slug: string };
}

export function generateMetadata({ params }: ProductPageProps) {
  return productMetadata(params.slug, "en");
}

export default function EnglishProductPage({ params }: ProductPageProps) {
  return <ProductView slug={params.slug} locale="en" />;
}
