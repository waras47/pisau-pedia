"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";

import { env } from "@/shared/config/env";
import { dictionaries, type DictionaryKey, type Locale } from "@/shared/i18n/dictionaries";
import { hasLocalePair, toLocalePath } from "@/shared/i18n/locale-path";
import {
  convertAmount,
  type Currency,
  type ExchangeRates,
  formatAmount,
  localeToCurrency,
} from "@/shared/lib/currency";

export { type Currency } from "@/shared/lib/currency";

const STORAGE_KEY = "pp_locale";
const CURRENCY_STORAGE_KEY = "pp_currency";

// One switch drives both: $ → English, Rp → Indonesian.
const currencyToLocale: Record<Currency, Locale> = { USD: "en", IDR: "id" };

/** The visitor's last choice in this browser; Indonesian until they make one. */
export function readStoredLocale(): Locale {
  const currency = localStorage.getItem(CURRENCY_STORAGE_KEY);
  if (currency === "USD" || currency === "IDR") return currencyToLocale[currency];
  return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "id";
}

function storeLocale(locale: Locale) {
  localStorage.setItem(STORAGE_KEY, locale);
  localStorage.setItem(CURRENCY_STORAGE_KEY, localeToCurrency[locale]);
}

interface LocaleContextValue {
  locale: Locale;
  currency: Currency;
  /** Choose the display currency; the language follows ($ → English, Rp → Indonesian). Remembered in this browser. */
  setCurrency: (currency: Currency) => void;
  t: (key: DictionaryKey) => string;
  formatPrice: (amount: number, sourceCurrency: string) => string;
  /** Convert an amount from sourceCurrency into the active display currency (numeric). */
  convert: (amount: number, sourceCurrency: string) => number;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

interface LocaleProviderProps {
  children: ReactNode;
  /** Language of this part of the site: "en" under /en, "id" elsewhere. */
  routeLocale: Locale;
  /** Rates read on the server, so dollar prices are already in the HTML. */
  initialRates?: ExchangeRates | null;
}

export function LocaleProvider({ children, routeLocale, initialRates = null }: LocaleProviderProps) {
  const pathname = usePathname();
  // Pages with both an Indonesian and an /en address: the address decides the
  // language. Other pages (cart, articles, …) follow the visitor's last choice.
  const isPaired = hasLocalePair(pathname);
  const [preferred, setPreferred] = useState<Locale>(routeLocale);
  const [rates, setRates] = useState<ExchangeRates | null>(initialRates);

  const locale = isPaired ? routeLocale : preferred;
  const currency = localeToCurrency[locale];

  useEffect(() => {
    if (isPaired) {
      storeLocale(routeLocale);
      setPreferred(routeLocale);
    } else {
      setPreferred(readStoredLocale());
    }
  }, [isPaired, routeLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (initialRates) return;
    fetch(`${env.apiBaseUrl}/exchange-rate`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data?.rates) setRates(json.data.rates);
      })
      .catch(() => {
        // Prices then stay in their own currency — better than a broken page
        // if the exchange-rate API is unreachable.
      });
  }, [initialRates]);

  const setCurrency = useCallback(
    (next: Currency) => {
      const nextLocale = currencyToLocale[next];
      storeLocale(nextLocale);
      setPreferred(nextLocale);
      if (isPaired && nextLocale !== routeLocale) {
        const { pathname: path, search, hash } = window.location;
        window.location.assign(toLocalePath(path + search + hash, nextLocale));
      }
    },
    [isPaired, routeLocale],
  );

  const t = useCallback(
    (key: DictionaryKey) => dictionaries[locale][key] ?? key,
    [locale],
  );

  const convert = useCallback(
    (amount: number, sourceCurrency: string) =>
      convertAmount(amount, sourceCurrency, currency, rates) ?? amount,
    [currency, rates],
  );

  const formatPrice = useCallback(
    (amount: number, sourceCurrency: string) => {
      const converted = convertAmount(amount, sourceCurrency, currency, rates);
      return converted === null
        ? formatAmount(amount, sourceCurrency)
        : formatAmount(converted, currency);
    },
    [currency, rates],
  );

  const value = useMemo(
    () => ({ locale, currency, setCurrency, t, formatPrice, convert }),
    [locale, currency, setCurrency, t, formatPrice, convert],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocaleCurrency() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocaleCurrency must be used within LocaleProvider");
  return ctx;
}
