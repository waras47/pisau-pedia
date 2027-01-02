import { type Metadata } from "next";

import { localeAlternates } from "@/shared/i18n/locale-alternates";

import { HomeView } from "../_store/HomeView";

export const metadata: Metadata = localeAlternates("/", "id");

export default function HomePage() {
  return <HomeView locale="id" />;
}
