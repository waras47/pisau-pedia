import { type ReactNode } from "react";

import { RootDocument, rootMetadata } from "../_root/RootDocument";
import { StoreShell } from "../_store/StoreShell";

export const metadata = rootMetadata("en");

/** English storefront with dollar prices. Pages are shared with (store) through ../_store. */
export default function EnglishStoreLayout({ children }: { children: ReactNode }) {
  return (
    <RootDocument lang="en">
      <StoreShell locale="en">{children}</StoreShell>
    </RootDocument>
  );
}
