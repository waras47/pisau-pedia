import { cache } from "react";

import { env } from "@/shared/config/env";

import { HttpError } from "./http-error";

// Jeda sebelum tiap percobaan ulang (ms).
const RETRY_DELAYS = [250, 600, 1200];
const TIMEOUT_MS = 10_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isTemporary = (status: number) => status === 429 || status >= 500;

/**
 * Server-side GET that tells "does not exist" apart from "could not be read".
 *
 * Returns null only when the API answers 404. A rate limit (429), a server
 * error or a network failure is retried, then thrown. Callers must not treat
 * a failure as "not found": doing so gave real products a "not found" page
 * with noindex, which makes Google drop them.
 *
 * `cache` shares one result between generateMetadata and the page. `signal`
 * also opts out of Next's own fetch memoization, which would otherwise hand
 * every retry the same failed response.
 */
export const fetchApiOrNull = cache(async (path: string): Promise<unknown> => {
  for (let attempt = 0; ; attempt++) {
    const delay = RETRY_DELAYS[attempt];
    try {
      const res = await fetch(`${env.apiBaseUrl}${path}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return ((await res.json()) as { data?: unknown }).data ?? null;
      if (res.status === 404) return null;
      throw new HttpError(res.status, `GET ${path} failed with ${res.status}`);
    } catch (error) {
      const permanent = error instanceof HttpError && !isTemporary(error.status);
      if (permanent || delay === undefined) throw error;
    }
    await wait(delay);
  }
});
