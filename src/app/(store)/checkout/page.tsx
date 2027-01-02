"use client";

import { Mail, MessageCircle } from "lucide-react";

import { Container } from "@/shared/ui/Container";

import { useStoreContact, whatsappLink } from "@/entities/store-contact";

import { useCart } from "@/features/cart";
import { CheckoutForm, CheckoutProvider, useCheckout } from "@/features/checkout";
import { useLocaleCurrency } from "@/features/locale-currency";

function InternationalShippingNotice() {
  const { t } = useLocaleCurrency();
  const contact = useStoreContact();

  return (
    <div className="mb-8 border border-border bg-surface p-4">
      <p className="text-sm font-semibold text-foreground">{t("checkout_intl_notice_title")}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t("checkout_intl_notice_body")}</p>
      <div className="mt-3 flex flex-wrap gap-4">
        <a
          href={whatsappLink(contact, "Halo Pisau Pedia, saya mau tanya soal pengiriman ke luar negeri.")}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <MessageCircle size={16} /> WhatsApp
        </a>
        <a
          href={`mailto:${contact.email}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <Mail size={16} /> {contact.email}
        </a>
      </div>
    </div>
  );
}

// Shown while prices are displayed in USD: the website checkout charges in
// IDR, so USD buyers pay by PayPal invoice arranged with the admin.
function PaypalNotice() {
  const { t, currency, formatPrice, locale } = useLocaleCurrency();
  const contact = useStoreContact();
  const { items, subtotal } = useCart();
  if (currency !== "USD") return null;

  const cartCurrency = items[0]?.currency ?? "IDR";
  const lines = items.map((it) => `- ${it.quantity}x ${it.name} (${formatPrice(it.price * it.quantity, it.currency)})`);
  const message =
    locale === "id"
      ? ["Halo Pisaupedia, saya ingin membayar dalam USD lewat PayPal untuk pesanan ini:", ...lines, `Subtotal: ${formatPrice(subtotal, cartCurrency)}`]
      : ["Hello Pisaupedia, I'd like to pay in USD via PayPal for this order:", ...lines, `Subtotal: ${formatPrice(subtotal, cartCurrency)}`];

  return (
    <div className="mb-6 border border-[#003087]/20 bg-[#003087]/[0.04] p-4">
      <p className="text-sm font-semibold text-foreground">{t("paypal_title")}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t("paypal_body")}</p>
      <a
        href={whatsappLink(contact, items.length ? message.join("\n") : message[0])}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
      >
        <MessageCircle size={16} /> {t("paypal_cta")}
      </a>
    </div>
  );
}

function OrderSummary() {
  const { items, subtotal } = useCart();
  const { formatPrice, convert, currency: displayCurrency, t } = useLocaleCurrency();
  const { shippingOption, freeShipping } = useCheckout();
  const cartCurrency = items[0]?.currency ?? "IDR";

  // Shipping cost from RajaOngkir is always IDR; the catalog subtotal is in the
  // cart's source currency. Convert both into the display currency before summing.
  const shippingCostIdr = freeShipping ? 0 : shippingOption?.cost ?? 0;
  const grandTotal = convert(subtotal, cartCurrency) + convert(shippingCostIdr, "IDR");

  return (
    <aside className="h-fit border border-border bg-surface p-6 lg:sticky lg:top-8">
      <h2 className="mb-6 font-display text-lg font-semibold tracking-tightest">{t("order_summary")}</h2>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("cart_empty")}</p>
      ) : (
        <>
          <div className="divide-y divide-border border-y border-border">
            {items.map((item) => (
              <div key={item.slug} className="flex items-center gap-4 py-4">
                <div className="relative h-16 w-16 flex-none overflow-hidden bg-muted">
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                  ) : null}
                  <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[11px] text-background">
                    {item.quantity}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.category}</p>
                </div>
                <span className="text-sm font-semibold">{formatPrice(item.price * item.quantity, item.currency)}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("subtotal")}</span>
            <span className="font-semibold">{formatPrice(subtotal, cartCurrency)}</span>
          </div>

          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Ongkir</span>
            <span className="font-semibold">
              {freeShipping ? "Gratis" : shippingOption ? formatPrice(shippingCostIdr, "IDR") : "—"}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-base">
            <span className="font-semibold">Total</span>
            <span className="font-semibold">{formatPrice(grandTotal, displayCurrency)}</span>
          </div>

          {!shippingOption && !freeShipping ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Pilih tujuan &amp; kurir untuk melihat ongkir.
            </p>
          ) : null}
        </>
      )}
    </aside>
  );
}

export default function CheckoutPage() {
  return (
    <CheckoutProvider>
      <section className="py-16">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <h1 className="mb-8 font-display text-3xl font-semibold tracking-tightest">Checkout</h1>
            <PaypalNotice />
            <InternationalShippingNotice />
            <CheckoutForm />
          </div>
          <OrderSummary />
        </Container>
      </section>
    </CheckoutProvider>
  );
}
