import { type Locale } from "./dictionaries";

// Halaman yang sudah punya pasangan berbahasa Inggris di bawah /en. Halaman
// lain (keranjang, artikel, info) masih satu alamat untuk kedua bahasa.
const PAIRED_PATH = /^\/(products|collections)\/[^/]+\/?$/;

function stripLocale(path: string): string {
  return path.replace(/^\/en(?=\/|$)/, "") || "/";
}

/** True when the page at `path` (with or without /en) exists in both languages. */
export function hasLocalePair(path: string): boolean {
  const base = stripLocale(path);
  return base === "/" || PAIRED_PATH.test(base);
}

/**
 * The address of an internal link in the given language: "/products/x" becomes
 * "/en/products/x" for English. External links and pages without an English
 * address are returned unchanged.
 */
export function toLocalePath(href: string, locale: Locale): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [, path = "/", suffix = ""] = /^([^?#]*)(.*)$/.exec(href) ?? [];
  if (!hasLocalePair(path)) return href;
  const base = stripLocale(path);
  if (locale === "id") return base + suffix;
  return (base === "/" ? "/en" : `/en${base}`) + suffix;
}
