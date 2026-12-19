import { env } from "@/shared/config/env";
import { Container } from "@/shared/ui/Container";

import { SALES_MAP_KEY, type SalesMapPoint, toSalesMapPoints } from "./sales-map";
import { WorldMapContent } from "./WorldMapContent";

async function getSalesMapPoints(): Promise<SalesMapPoint[]> {
  try {
    const res = await fetch(`${env.apiBaseUrl}/site-contents/${SALES_MAP_KEY}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return toSalesMapPoints(json?.data?.value);
  } catch {
    return [];
  }
}

/** Homepage "shipped worldwide" map; hidden until the admin adds a location. */
export async function WorldMap() {
  const points = await getSalesMapPoints();
  if (points.length === 0) return null;

  return (
    <section className="bg-surface pb-4 pt-16 sm:pb-6 sm:pt-20">
      <Container>
        <WorldMapContent points={points} />
      </Container>
    </section>
  );
}
