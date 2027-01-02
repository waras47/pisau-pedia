import { type ReactNode } from "react";

import { RootDocument, rootMetadata } from "../_root/RootDocument";

export const metadata = rootMetadata("id");

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="id">{children}</RootDocument>;
}
