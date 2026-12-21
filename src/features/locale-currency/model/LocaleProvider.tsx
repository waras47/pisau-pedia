"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { env } from "@/shared/config/env";
import { dictionaries, type DictionaryKey, type Locale } from "@/shared/i18n/dictionaries";

const STORAGE_KEY = "pp_locale";
const CURRENCY_STORAGE_KEY = "pp_currency";
const DEFAULT_LOCALE: Locale = "id";

export type Currency = "USD" | "IDR";

// Until the visitor picks a currency, it follows the language.
const localeToCurrency: Record<Locale, Currency> = { en: "USD", id: "IDR" };
// Each currency is formatted the way its own market writes it ("Rp4.100.000", "$231.25").
const currencyToLocale: Record<Currency, Locale> = { USD: "en", IDR: "id" };
const currencyToIntl: Record<Currency, string> = { USD: "en-US", IDR: "id-ID" };

interface LocaleContextValue {
  locale: Locale;
  currency: Currency;
  setLocale: (locale: Locale) => void;
  /** Choose the display currency; the language follows ($ → English, Rp → Indonesian). Remembered in this browser. */
  setCurrency: (currency: Currency) => void;
  t: (key: DictionaryKey) => string;
  formatPrice: (amount: number, sourceCurrency: string) => string;
  /** Convert an amount from sourceCurrency into the active display currency (numeric). */
  convert: (amount: number, sourceCurrency: string) => number;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [chosenCurrency, setChosenCurrency] = useState<Currency | null>(null);
  const [rates, setRates] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "id") {
      setLocaleState(stored);
    }
    const storedCurrency = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (storedCurrency === "USD" || storedCurrency === "IDR") {
      setChosenCurrency(storedCurrency);
      // One switch drives both: language always follows the saved currency.
      setLocaleState(currencyToLocale[storedCurrency]);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    fetch(`${env.apiBaseUrl}/exchange-rate`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data?.rates) setRates(json.data.rates);
      })
      .catch(() => {
        // Silently fall back to raw (unconverted) prices — better than a
        // broken page if the exchange-rate API is unreachable.
      });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem(STORAGE_KEY, next);
  }, []);

  // One switch for both: $ → English, Rp → Indonesian.
  const setCurrency = useCallback((next: Currency) => {
    setChosenCurrency(next);
    localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    setLocale(currencyToLocale[next]);
  }, [setLocale]);

  const currency = chosenCurrency ?? localeToCurrency[locale];

  const t = useCallback(
    (key: DictionaryKey) => dictionaries[locale][key] ?? key,
    [locale],
  );

  const convert = useCallback(
    (amount: number, sourceCurrency: string) => {
      const target = currency;
      if (rates && sourceCurrency !== target) {
        const fromRate = rates[sourceCurrency];
        const toRate = rates[target];
        if (fromRate && toRate) {
          return (amount / fromRate) * toRate;
        }
      }
      return amount;
    },
    [currency, rates],
  );

  const formatPrice = useCallback(
    (amount: number, sourceCurrency: string) => {
      const target = currency;
      return new Intl.NumberFormat(currencyToIntl[target], {
        style: "currency",
        currency: target,
        maximumFractionDigits: target === "IDR" ? 0 : 2,
      }).format(convert(amount, sourceCurrency));
    },
    [currency, convert],
  );

  const value = useMemo(
    () => ({ locale, currency, setLocale, setCurrency, t, formatPrice, convert }),
    [locale, currency, setLocale, setCurrency, t, formatPrice, convert],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocaleCurrency() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useLocaleCurrency must be used within LocaleProvider");
  return ctx;
}
