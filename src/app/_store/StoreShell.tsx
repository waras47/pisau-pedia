import { type ReactNode } from "react";

import { getExchangeRates } from "@/shared/api/get-exchange-rates";
import { type Locale } from "@/shared/i18n/dictionaries";

import { StoreContactProvider } from "@/entities/store-contact";
import { getStoreContact } from "@/entities/store-contact/api/get-store-contact";

import { AuthProvider } from "@/features/auth/model/AuthProvider";
import { CartProvider } from "@/features/cart";
import { LocaleProvider } from "@/features/locale-currency";
import { MetaPixel } from "@/features/meta-pixel";
import { ThemeProvider } from "@/features/theme-toggle";

import { Footer } from "@/widgets/footer";
import { Header } from "@/widgets/header";
import { MarketplaceButton } from "@/widgets/marketplace-button";
import { PromoPopup } from "@/widgets/promo-popup/PromoPopup";
import { SitePromoPopup } from "@/widgets/site-promo-popup/SitePromoPopup";
import { WhatsAppButton } from "@/widgets/whatsapp-button";

/** Header, footer and providers around every storefront page, in the given language. */
export async function StoreShell({
  children,
  locale,
}: {
  children: ReactNode;
  locale: Locale;
}) {
  const [contact, rates] = await Promise.all([getStoreContact(), getExchangeRates()]);
  return (
    <StoreContactProvider value={contact}>
      <ThemeProvider>
        <LocaleProvider routeLocale={locale} initialRates={rates}>
          <AuthProvider>
            <CartProvider>
              <MetaPixel />
              <Header />
              <main>{children}</main>
              <Footer contact={contact} />
              <WhatsAppButton contact={contact} />
              <MarketplaceButton />
              <PromoPopup />
              <SitePromoPopup />
            </CartProvider>
          </AuthProvider>
        </LocaleProvider>
      </ThemeProvider>
    </StoreContactProvider>
  );
}
