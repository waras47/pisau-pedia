"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { useLocaleCurrency } from "@/features/locale-currency/model/LocaleProvider";

/** Button under the knife grid: the heading link is hidden on mobile, so this one is the main way to the full list. */
export function KnivesRowViewAll() {
  const { t } = useLocaleCurrency();

  return (
    <div className="flex justify-center">
      <Link
        href="/collections/knives"
        className="inline-flex h-12 items-center justify-center gap-2 border border-foreground/30 px-10 text-sm font-medium uppercase tracking-widest2 text-foreground transition-colors duration-200 hover:border-foreground hover:bg-foreground hover:text-background"
      >
        {t("new_arrivals_view_all")}
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}
