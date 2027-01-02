export type PaymentMethod = "cash" | "transfer" | "qris" | "card";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Tunai" },
  { value: "transfer", label: "Transfer" },
  { value: "qris", label: "QRIS" },
  { value: "card", label: "Kartu" },
];

export function paymentLabel(method: string): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

export interface PosProduct {
  id: string;
  name: string;
  sku: string | null;
  price: number;
  stock: number;
  is_active: boolean;
  image: string | null;
}

export interface OfflineSaleItem {
  product_id: string | null;
  sku: string;
  product_name: string;
  list_price: number;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OfflineSale {
  id: string;
  sale_number: string;
  status: "completed" | "void";
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_due: number;
  customer_name: string | null;
  customer_phone: string | null;
  note: string | null;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  items: OfflineSaleItem[];
}

export interface OfflineSaleDay {
  date: string;
  count: number;
  total: number;
  by_method: Partial<Record<PaymentMethod, number>>;
  voided: number;
  sales: OfflineSale[];
}

export interface CreateOfflineSaleInput {
  items: { product_id: string; quantity: number; unit_price: number }[];
  discount: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  customer_name: string;
  customer_phone: string;
  note: string;
}

export function formatRupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

function formatSaleTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Plain-text receipt for sending over WhatsApp. */
export function receiptText(sale: OfflineSale): string {
  const lines = [
    `*PISAUPEDIA* — Nota ${sale.sale_number}`,
    formatSaleTime(sale.created_at),
    "",
  ];
  for (const it of sale.items) {
    lines.push(
      it.product_name,
      `  ${it.quantity} × ${formatRupiah(it.unit_price)} = ${formatRupiah(it.line_total)}`,
    );
  }
  lines.push("");
  if (sale.discount > 0) {
    lines.push(
      `Subtotal  ${formatRupiah(sale.subtotal)}`,
      `Diskon  -${formatRupiah(sale.discount)}`,
    );
  }
  lines.push(
    `*TOTAL  ${formatRupiah(sale.total)}* (${paymentLabel(sale.payment_method)})`,
  );
  if (sale.payment_method === "cash" && sale.change_due > 0) {
    lines.push(
      `Dibayar  ${formatRupiah(sale.amount_paid)}`,
      `Kembali  ${formatRupiah(sale.change_due)}`,
    );
  }
  lines.push("", "Terima kasih telah berbelanja di Pisaupedia 🙏", "pisaupedia.com");
  return lines.join("\n");
}

/** wa.me link with the receipt; without a number WhatsApp asks which chat to send to. */
export function receiptWhatsappLink(sale: OfflineSale, digits: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(receiptText(sale))}`;
}
