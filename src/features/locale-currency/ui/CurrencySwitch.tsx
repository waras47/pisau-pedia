"use client";

import { cn } from "@/shared/lib/utils";

import { type Currency, useLocaleCurrency } from "../model/LocaleProvider";

function FlagID() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-full w-full">
      <rect width="20" height="10" fill="#E12A2A" />
      <rect y="10" width="20" height="10" fill="#FFFFFF" />
    </svg>
  );
}

function FlagUS() {
  const stripes = Array.from({ length: 7 }, (_, i) => (
    <rect key={i} y={(i * 2 * 20) / 13} width="20" height={20 / 13} fill="#B22234" />
  ));
  const stars = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      stars.push(<circle key={`${r}-${c}`} cx={1.3 + c * 2.2 + (r % 2) * 1.1} cy={1.3 + r * 2.4} r="0.45" fill="#FFFFFF" />);
    }
  }
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="h-full w-full">
      <rect width="20" height="20" fill="#FFFFFF" />
      {stripes}
      <rect width="10" height={(7 * 20) / 13} fill="#3C3B6E" />
      {stars}
    </svg>
  );
}

const OPTIONS: { value: Currency; flag: () => JSX.Element }[] = [
  { value: "IDR", flag: FlagID },
  { value: "USD", flag: FlagUS },
];

/** Segmented IDR / USD switch; the choice applies to every price on the site. */
export function CurrencySwitch({ className, compact }: { className?: string; compact?: boolean }) {
  const { currency, setCurrency, t } = useLocaleCurrency();

  return (
    <div
      role="radiogroup"
      aria-label={t("currency_label")}
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-surface",
        compact ? "gap-0.5 p-0.5" : "gap-1 p-1",
        className,
      )}
    >
      {OPTIONS.map(({ value, flag: Flag }) => {
        const active = currency === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setCurrency(value)}
            className={cn(
              "inline-flex items-center rounded-full font-semibold tracking-wide transition-colors duration-200",
              compact ? "gap-1 px-1.5 py-0.5 text-[11px]" : "gap-1.5 px-2.5 py-1 text-xs",
              active ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span className={cn("overflow-hidden rounded-full ring-1 ring-black/10", compact ? "h-3.5 w-3.5" : "h-4 w-4")}>
              <Flag />
            </span>
            {value}
          </button>
        );
      })}
    </div>
  );
}
