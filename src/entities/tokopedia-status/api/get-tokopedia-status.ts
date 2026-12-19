import {
  normalizeTokopediaStatus,
  TOKOPEDIA_STATUS_URL,
  type TokopediaStatus,
} from "../model/tokopedia-status";

/** Server-side read, cached for 2 minutes; null when n8n can't be reached. */
export async function getTokopediaStatus(): Promise<TokopediaStatus | null> {
  try {
    const res = await fetch(TOKOPEDIA_STATUS_URL, { next: { revalidate: 120 } });
    if (!res.ok) return null;
    return normalizeTokopediaStatus(await res.json());
  } catch {
    return null;
  }
}
