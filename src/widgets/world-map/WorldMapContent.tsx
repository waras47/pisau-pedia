"use client";

import { SectionHeading } from "@/shared/ui/SectionHeading";

import { useLocaleCurrency } from "@/features/locale-currency/model/LocaleProvider";

import { type SalesMapPoint } from "./sales-map";
import { WorldMapSvg } from "./WorldMapSvg";

interface WorldMapContentProps {
  points: SalesMapPoint[];
}

export function WorldMapContent({ points }: WorldMapContentProps) {
  const { t } = useLocaleCurrency();

  return (
    <div className="flex flex-col gap-6">
      <SectionHeading eyebrow={t("world_map_eyebrow")} title={t("world_map_title")} description={t("world_map_desc")} />
      <WorldMapSvg points={points} label={t("world_map_title")} />
    </div>
  );
}
