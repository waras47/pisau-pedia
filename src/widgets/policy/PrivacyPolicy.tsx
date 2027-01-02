"use client";

import { useLocaleCurrency } from "@/features/locale-currency";

import { PolicyDocument } from "./PolicyDocument";
import { privacyPolicyContent } from "./privacy-policy.content";
import { useStoreContactPolicy } from "./useStoreContactPolicy";

export function PrivacyPolicy() {
  const { locale } = useLocaleCurrency();
  return <PolicyDocument content={useStoreContactPolicy(privacyPolicyContent[locale])} />;
}
