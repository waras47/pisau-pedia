import { type ReactNode } from "react";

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

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const contact = await getStoreContact();
  return (
    <StoreContactProvider value={contact}>
    <ThemeProvider>
      <LocaleProvider>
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
