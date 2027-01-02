import { cache } from "react";

import { env } from "@/shared/config/env";
import { type ExchangeRates } from "@/shared/lib/currency";

/** Server-side read of the exchange rates; null when the backend is unreachable. */
export const getExchangeRates = cache(async (): Promise<ExchangeRates | null> => {
  try {
    const res = await fetch(`${env.apiBaseUrl}/exchange-rate`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const rates = (await res.json())?.data?.rates as ExchangeRates | undefined;
    // Only the two currencies the store shows; the full list has 160+.
    return rates?.USD && rates.IDR ? { USD: rates.USD, IDR: rates.IDR } : null;
  } catch {
    return null;
  }
});
