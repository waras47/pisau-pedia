"use client";

import { useLocaleCurrency } from "@/features/locale-currency/model/LocaleProvider";

import { type MarketplaceLink, marketplaceLogo } from "./marketplace-links";

/** Round marketplace buttons in a row, left of the WhatsApp button; each opens that store. */
export function MarketplaceLinks({ links }: { links: MarketplaceLink[] }) {
  const { t } = useLocaleCurrency();

  return (
    <div className="fixed bottom-5 right-24 z-40 flex max-w-[calc(100vw-7.5rem)] flex-row flex-wrap-reverse justify-end gap-3">
      {links.map((l) => {
        const logo = marketplaceLogo(l.name, l.logo);
        return (
          <a
            key={`${l.name}-${l.url}`}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.name}
            aria-label={`${t("marketplace_title")} ${l.name}`}
            className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white shadow-xl ring-1 ring-black/5 transition-transform hover:scale-105"
          >
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={l.name}
                width={56}
                height={56}
                // Uploaded logos (often a round badge on a wide canvas) fill the
                // whole button; the built-in Tokopedia/Shopee icons keep their padding.
                className={l.logo ? "h-full w-full object-cover" : "h-9 w-9 object-contain"}
              />
            ) : (
              <span className="max-w-[3rem] truncate px-1 text-xs font-semibold text-neutral-700">
                {l.name}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}
