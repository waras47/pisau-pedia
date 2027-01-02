import { collectionMetadata, CollectionView } from "../../../_store/CollectionView";

interface CollectionPageProps {
  params: { handle: string };
}

export function generateMetadata({ params }: CollectionPageProps) {
  return collectionMetadata(params.handle, "en");
}

export default function EnglishCollectionPage({ params }: CollectionPageProps) {
  return <CollectionView handle={params.handle} locale="en" />;
}
