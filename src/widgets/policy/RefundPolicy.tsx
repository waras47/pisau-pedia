"use client";

import { useLocaleCurrency } from "@/features/locale-currency";

import { PolicyDocument } from "./PolicyDocument";
import { refundPolicyContent } from "./refund-policy.content";
import { useStoreContactPolicy } from "./useStoreContactPolicy";

export function RefundPolicy() {
  const { locale } = useLocaleCurrency();
  return <PolicyDocument content={useStoreContactPolicy(refundPolicyContent[locale])} />;
}
