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
  const countries = Array.from(
    points.reduce((m, p) => {
      if (p.country) m.set(p.country, (m.get(p.country) ?? 0) + 1);
      return m;
    }, new Map<string, number>()),
  ).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <SectionHeading eyebrow={t("world_map_eyebrow")} title={t("world_map_title")} description={t("world_map_desc")} />
        <dl className="flex shrink-0 gap-8">
          {countries.length > 0 ? (
            <div className="flex flex-col">
              <dt className="order-2 text-xs uppercase tracking-widest2 text-muted-foreground">{t("world_map_countries")}</dt>
              <dd className="font-display text-4xl font-semibold tabular-nums">{countries.length}</dd>
            </div>
          ) : null}
          <div className="flex flex-col">
            <dt className="order-2 text-xs uppercase tracking-widest2 text-muted-foreground">{t("world_map_cities")}</dt>
            <dd className="font-display text-4xl font-semibold tabular-nums">{points.length}</dd>
          </div>
        </dl>
      </div>

      <WorldMapSvg points={points} label={t("world_map_title")} />

      {countries.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {countries.map(([country, n]) => (
            <li key={country} className="border border-border px-3 py-1.5 text-sm text-foreground/80">
              {country}
              {n > 1 ? <span className="ml-1.5 text-muted-foreground">×{n}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
