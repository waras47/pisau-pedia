import { type ReactNode } from "react";
import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";

import { siteConfig } from "@/shared/config/site.config";
import { type Locale } from "@/shared/i18n/dictionaries";

import "../globals.css";

// Font di-host sendiri (latin subset, variable) supaya build tidak bergantung
// pada fetch ke fonts.googleapis.com, yang bikin `next/font/google` gagal di CI.
const spaceGrotesk = localFont({
  src: [{ path: "../fonts/space-grotesk-variable.woff2", weight: "300 700", style: "normal" }],
  variable: "--font-display",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const inter = localFont({
  src: [{ path: "../fonts/inter-variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

const newsreader = localFont({
  src: [
    { path: "../fonts/newsreader-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/newsreader-italic.woff2", weight: "500", style: "italic" },
  ],
  variable: "--font-accent",
  display: "swap",
});

const SITE_TEXT: Record<Locale, { title: string; description: string }> = {
  id: {
    title: `${siteConfig.tagline} — ${siteConfig.name}`,
    description: siteConfig.description,
  },
  en: {
    title: `Japanese-Style Kitchen Knives from Indonesia — ${siteConfig.name}`,
    description:
      "Kitchen knives from Indonesia in Japanese shapes: gyuto, bunka, petty, honesuki, slicer and more. Choose your steel and handle, or build a custom knife. Prices in USD.",
  },
};

/** Site-wide metadata. Each root layout exports the one for its language. */
export function rootMetadata(locale: Locale): Metadata {
  const { title, description } = SITE_TEXT[locale];
  return {
    metadataBase: new URL(siteConfig.siteUrl),
    title,
    description,
    manifest: "/manifest.json",
    // Verifikasi kepemilikan situs untuk Google Merchant Center / Search Console.
    verification: {
      google: "i7TiZQA-LkJ0jiQZj0xCQbvEhNG64yKCTBr5nQoY0w8",
    },
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "id_ID",
      alternateLocale: locale === "en" ? "id_ID" : "en_US",
      siteName: siteConfig.name,
      title,
      description,
    },
  };
}

const organizationJsonLd = (locale: Locale) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: siteConfig.name,
  url: siteConfig.siteUrl,
  description: SITE_TEXT[locale].description,
  address: {
    "@type": "PostalAddress",
    addressCountry: "ID",
  },
  sameAs: Object.values(siteConfig.social).filter((url) => url.startsWith("http")),
});

/**
 * <html> and <body> shared by every root layout: (store) and the admin panel in
 * Indonesian, /en in English. Separate root layouts let the server send the
 * right `lang` for each.
 */
export function RootDocument({ children, lang }: { children: ReactNode; lang: Locale }) {
  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${inter.variable} ${newsreader.variable}`}
    >
      <body className="font-body antialiased">
        <Script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-5FF9C3V852"
          strategy="afterInteractive"
        />
        <Script id="ga4" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-5FF9C3V852');`}
        </Script>
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd(lang)) }}
        />
        {children}
      </body>
    </html>
  );
}
