"use client";

import { useStoreContact } from "@/entities/store-contact";

import type { PolicyContent } from "./PolicyDocument";

/**
 * Policy texts write {whatsapp}, {email} and {address} instead of the real
 * details; this fills them from the admin-edited store contact
 * (Konten Website → "Kontak & Alamat Toko").
 */
export function useStoreContactPolicy(content: PolicyContent): PolicyContent {
  const contact = useStoreContact();
  const fill = (text: string) =>
    text
      .replaceAll("{whatsapp}", contact.whatsapp)
      .replaceAll("{email}", contact.email)
      .replaceAll("{address}", contact.address.replace(/\s*\n\s*/g, ", "));
  return {
    ...content,
    intro: fill(content.intro),
    sections: content.sections.map((s) => ({
      ...s,
      body: s.body.map(fill),
      list: s.list?.map(fill),
    })),
  };
}
