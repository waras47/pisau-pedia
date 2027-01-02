
import { env } from "@/shared/config/env";
import { dictionaries, type Locale } from "@/shared/i18n/dictionaries";
import { Container } from "@/shared/ui/Container";

import { LocaleLink } from "@/features/locale-currency";

import { PromoImage } from "./PromoBannerClient";

interface ActivePromo {
  id: string;
  title: string;
  description?: string;
  discount_percent: number;
  popup_image?: string;
  start_date: string;
  end_date: string;
}

async function getActivePromo(): Promise<ActivePromo | null> {
  try {
    const res = await fetch(`${env.apiBaseUrl}/site-promos/active`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data ?? null;
  } catch {
    return null;
  }
}

function formatDate(dateStr: string, locale: Locale) {
  const d = new Date(dateStr);
  return d.toLocaleDateString(locale === "en" ? "en-US" : "id-ID", { day: "numeric", month: "short" });
}

export async function PromoBanner({ locale }: { locale: Locale }) {
  const text = dictionaries[locale];
  const promo = await getActivePromo();
  if (!promo) return null;

  return (
    <section className="border-b border-border bg-surface">
      <Container className="py-0">
        <div className="flex flex-col items-center justify-center gap-6 py-8 lg:flex-row lg:gap-10">
          <PromoImage
            title={promo.title}
            discountPercent={promo.discount_percent}
            imageUrl={promo.popup_image}
          />

          <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {text.promo_up_to.replace("{percent}", String(promo.discount_percent))}
            </p>
            <h2 className="text-2xl font-bold uppercase tracking-tight text-foreground sm:text-3xl">
              {promo.title}
            </h2>
            {promo.description && (
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                {promo.description}
              </p>
            )}
            <p className="text-sm text-foreground/80">
              {text.promo_from} <span className="font-semibold">{formatDate(promo.start_date, locale)}</span> {text.promo_until}{" "}
              <span className="font-semibold">{formatDate(promo.end_date, locale)}</span>
            </p>
            <LocaleLink
              href="/collections/knives"
              className="mt-2 inline-block border border-foreground px-8 py-3 text-xs font-semibold uppercase tracking-widest text-foreground transition-colors hover:bg-foreground hover:text-background"
            >
              {text.promo_shop_now} &rarr;
            </LocaleLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
