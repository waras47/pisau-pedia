import "server-only";

/**
 * Klien OmniToko untuk sisi server. API key hanya dibaca dari environment
 * (OMNITOKO_API_KEY, tanpa prefix NEXT_PUBLIC_) sehingga tidak pernah masuk
 * ke bundle browser, database, maupun repo.
 */
const BASE_URL = process.env.OMNITOKO_BASE_URL ?? "https://app.omnitoko.com/api/v1";

export function isOmnitokoConfigured(): boolean {
  return Boolean(process.env.OMNITOKO_API_KEY);
}

export class OmnitokoError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function omnitokoFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.OMNITOKO_API_KEY;
  if (!key) throw new OmnitokoError(503, "OMNITOKO_API_KEY belum diatur di server");

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Beberapa endpoint OmniToko menolak request tanpa User-Agent browser.
      "User-Agent": "Mozilla/5.0 (compatible; PisaupediaAdmin/1.0)",
      ...init.headers,
    },
  });
  const json = (await res.json().catch(() => null)) as (T & { error?: string; message?: string }) | null;
  if (!res.ok) {
    throw new OmnitokoError(res.status, json?.error ?? json?.message ?? `OmniToko ${res.status}`);
  }
  return json as T;
}
