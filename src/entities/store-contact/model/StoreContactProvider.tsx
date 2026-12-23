"use client";

import { createContext, type ReactNode, useContext } from "react";

import { DEFAULT_STORE_CONTACT, type StoreContact } from "./store-contact";

const StoreContactContext = createContext<StoreContact>(DEFAULT_STORE_CONTACT);

/** Hands the server-fetched contact details to client components (checkout, policies). */
export function StoreContactProvider({ value, children }: { value: StoreContact; children: ReactNode }) {
  return <StoreContactContext.Provider value={value}>{children}</StoreContactContext.Provider>;
}

export function useStoreContact(): StoreContact {
  return useContext(StoreContactContext);
}
