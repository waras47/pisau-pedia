import { type Locale } from "@/shared/i18n/dictionaries";

export type Currency = "USD" | "IDR";
/** Units of each currency per 1 USD, as returned by /exchange-rate. */
export type ExchangeRates = Record<string, number>;

export const localeToCurrency: Record<Locale, Currency> = { en: "USD", id: "IDR" };

// Each currency is formatted the way its own market writes it ("Rp4.100.000", "$231.25").
const currencyToIntl: Record<Currency, string> = { USD: "en-US", IDR: "id-ID" };

/** Null when the rate is unknown, so callers never label one currency as another. */
export function convertAmount(
  amount: number,
  from: string,
  to: Currency,
  rates: ExchangeRates | null,
): number | null {
  if (from === to) return amount;
  const fromRate = rates?.[from];
  const toRate = rates?.[to];
  return fromRate && toRate ? (amount / fromRate) * toRate : null;
}

export function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat(currencyToIntl[currency as Currency] ?? "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "IDR" ? 0 : 2,
  }).format(amount);
}
