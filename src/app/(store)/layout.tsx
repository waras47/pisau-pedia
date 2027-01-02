import { type ReactNode } from "react";

import { RootDocument, rootMetadata } from "../_root/RootDocument";
import { StoreShell } from "../_store/StoreShell";

export const metadata = rootMetadata("id");

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <RootDocument lang="id">
      <StoreShell locale="id">{children}</StoreShell>
    </RootDocument>
  );
}
