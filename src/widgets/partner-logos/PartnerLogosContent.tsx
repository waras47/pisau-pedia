"use client";

import { SectionHeading } from "@/shared/ui/SectionHeading";

import { useLocaleCurrency } from "@/features/locale-currency/model/LocaleProvider";

import { DEFAULT_PARTNER_TITLE, type PartnerLogo } from "./partner-logos";

interface PartnerLogosContentProps {
  titleId: string;
  titleEn: string;
  partners: PartnerLogo[];
}

export function PartnerLogosContent({ titleId, titleEn, partners }: PartnerLogosContentProps) {
  const { locale } = useLocaleCurrency();
  const title =
    locale === "id" ? titleId || titleEn || DEFAULT_PARTNER_TITLE.id : titleEn || titleId || DEFAULT_PARTNER_TITLE.en;

  return (
    <div className="flex flex-col items-center gap-10">
      <SectionHeading title={title} align="center" />
      <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-8">
        {partners.map((p, i) => {
          const img = (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.logo}
              alt={p.name}
              title={p.name || undefined}
              loading="lazy"
              className="h-12 w-auto max-w-[160px] object-contain opacity-70 grayscale transition duration-300 hover:opacity-100 hover:grayscale-0 sm:h-14"
            />
          );
          return (
            <li key={`${p.logo}-${i}`}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={p.name || undefined}>
                  {img}
                </a>
              ) : (
                img
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
