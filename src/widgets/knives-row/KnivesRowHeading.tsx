"use client";

import { ArrowRight } from "lucide-react";

import { SectionHeading } from "@/shared/ui/SectionHeading";

import { LocaleLink, useLocaleCurrency } from "@/features/locale-currency";

export function KnivesRowHeading() {
  const { t } = useLocaleCurrency();

  return (
    <div className="flex items-end justify-between gap-4">
      <SectionHeading title={t("knives_row_title")} />
      <LocaleLink
        href="/collections/knives"
        className="hidden shrink-0 items-center gap-1.5 text-sm font-medium uppercase tracking-widest2 text-accent sm:inline-flex"
      >
        {t("new_arrivals_view_all")}
        <ArrowRight size={14} />
      </LocaleLink>
    </div>
  );
}
