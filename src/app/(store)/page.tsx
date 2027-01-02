import { type Metadata } from "next";

import { BrowseCategories } from "@/widgets/browse-categories";
import { CategoryBanners } from "@/widgets/category-banners";
import { FeaturedCollection } from "@/widgets/featured-collection";
import { Hero } from "@/widgets/hero";
import { HomepageVideos } from "@/widgets/homepage-videos";
import { InstagramFeed } from "@/widgets/instagram-feed";
import { KnivesRow } from "@/widgets/knives-row";
import { MonthlyPick } from "@/widgets/monthly-pick";
import { NewArrivals } from "@/widgets/new-arrivals";
import { PartnerLogos } from "@/widgets/partner-logos";
import { PromoBanner } from "@/widgets/promo-banner";
import { Testimonials } from "@/widgets/testimonials";
import { TrustBadges } from "@/widgets/trust-badges";
import { WorldMap } from "@/widgets/world-map";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <PromoBanner />
      <WorldMap />
      <FeaturedCollection />
      <KnivesRow />
      <HomepageVideos />
      <InstagramFeed />
      <CategoryBanners />
      <MonthlyPick />
      <NewArrivals />
      <TrustBadges />
      <PartnerLogos />
      <Testimonials />
      <BrowseCategories />
    </>
  );
}
