"use client";

import { useEffect, useRef, useState } from "react";

import { useLocaleCurrency } from "@/features/locale-currency/model/LocaleProvider";

import { type MarketplaceLink, marketplaceLogo } from "./marketplace-links";

/** Floating shop button, left of the WhatsApp one; opens a list of marketplace store links. */
export function MarketplacePopup({ links }: { links: MarketplaceLink[] }) {
  const { t } = useLocaleCurrency();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="fixed bottom-5 right-24 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label={t("marketplace_title")}
          className="absolute bottom-full right-0 mb-3 w-60 rounded-xl border border-foreground/10 bg-surface p-3 text-foreground shadow-xl sm:w-64"
        >
          <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wider text-foreground/60">
            {t("marketplace_title")}
          </p>
          <ul className="flex max-h-72 flex-col gap-1 overflow-auto">
            {links.map((l) => (
              <li key={`${l.name}-${l.url}`}>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-foreground/5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {marketplaceLogo(l.name) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={marketplaceLogo(l.name) as string}
                        alt=""
                        width={24}
                        height={24}
                        className="h-6 w-6 shrink-0"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-foreground/10 text-xs font-semibold uppercase"
                      >
                        {l.name.charAt(0)}
                      </span>
                    )}
                    <span className="truncate">{l.name}</span>
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    className="h-4 w-4 shrink-0 opacity-50"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 17 17 7M8 7h9v9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("marketplace_title")}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-copper text-copper-foreground shadow-xl transition-transform hover:scale-105"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path d="M6 7h12l1 13H5L6 7Z" strokeLinejoin="round" />
          <path d="M9 10V6a3 3 0 0 1 6 0v4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
