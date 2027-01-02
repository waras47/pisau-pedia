import { type Metadata } from "next";

import { type Locale } from "./dictionaries";
import { toLocalePath } from "./locale-path";

/**
 * Canonical + hreflang for a page that exists in both languages. Each version
 * is its own canonical and points to the other. `hasEnglish: false` (no English
 * text yet) leaves the pair out and keeps the /en page away from Google.
 */
export function localeAlternates(
  path: string,
  locale: Locale,
  hasEnglish = true,
): Pick<Metadata, "alternates" | "robots"> {
  const canonical = toLocalePath(path, locale);
  if (!hasEnglish) {
    return {
      alternates: { canonical },
      ...(locale === "en" ? { robots: { index: false, follow: true } } : {}),
    };
  }
  const en = toLocalePath(path, "en");
  return {
    alternates: {
      canonical,
      languages: { id: toLocalePath(path, "id"), en, "x-default": en },
    },
  };
}
