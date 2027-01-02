import { cache } from "react";

import { env } from "@/shared/config/env";

import { normalizeStoreContact, STORE_CONTACT_KEY, type StoreContact } from "../model/store-contact";

/**
 * Server-side read of the admin-edited contact details. Cached for a minute
 * so every page doesn't hit the API; any failure falls back to the defaults,
 * so the footer never breaks.
 */
export const getStoreContact = cache(async (): Promise<StoreContact> => {
  try {
    const res = await fetch(`${env.apiBaseUrl}/site-contents/${STORE_CONTACT_KEY}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return normalizeStoreContact(null);
    const json = await res.json();
    return normalizeStoreContact(json?.data?.value);
  } catch {
    return normalizeStoreContact(null);
  }
});
