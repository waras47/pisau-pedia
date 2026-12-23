"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HttpError } from "@/shared/api/http-error";

import {
  createOfflineSale,
  fetchOfflineSales,
  fetchPosProducts,
  formatRupiah,
  type OfflineSale,
  type OfflineSaleDay,
  PAYMENT_METHODS,
  paymentLabel,
  type PaymentMethod,
  type PosProduct,
  receiptWhatsappLink,
  voidOfflineSale,
} from "@/entities/offline-sale";
import { toWhatsappDigits } from "@/entities/store-contact";

interface CartLine {
  product: PosProduct;
  quantity: number;
  unitPrice: number;
}

function todayWib(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function timeWib(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof HttpError ? err.message : fallback;
}

/** Text input for whole Rupiah amounts, shown with thousand separators. */
function RupiahInput({
  value,
  onChange,
  className = "",
  ariaLabel,
  autoFocus,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
  ariaLabel: string;
  autoFocus?: boolean;
}) {
  return (
    <div
      className={`flex items-center rounded-lg border border-gray-200 bg-white px-2 focus-within:border-emerald-400 ${className}`}
    >
      <span className="text-xs text-gray-400">Rp</span>
      <input
        type="text"
        inputMode="numeric"
        autoFocus={autoFocus}
        aria-label={ariaLabel}
        value={value ? value.toLocaleString("id-ID") : ""}
        placeholder="0"
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
        className="w-full bg-transparent px-1 py-1.5 text-right text-sm outline-none"
      />
    </div>
  );
}

/** Square product thumbnail with a neutral placeholder when there is no photo. */
function Thumb({ src, className = "" }: { src: string | null; className?: string }) {
  return (
    <div className={`shrink-0 overflow-hidden rounded-md bg-gray-100 ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : null}
    </div>
  );
}

export default function PosPage() {
  const [tab, setTab] = useState<"sell" | "history">("sell");
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  const showToast = useCallback((msg: string, type: "ok" | "err") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Kasir (POS)</h1>
          <p className="text-sm text-gray-400">
            Catat penjualan langsung di toko. Stok website ikut berkurang otomatis.
          </p>
        </div>
        <div className="flex rounded-lg bg-gray-100 p-1 text-sm">
          {(
            [
              ["sell", "Penjualan"],
              ["history", "Riwayat"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-4 py-1.5 font-medium ${tab === key ? "bg-white text-gray-800 shadow-sm" : "text-gray-500"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === "sell" ? (
        <SellTab showToast={showToast} />
      ) : (
        <HistoryTab showToast={showToast} />
      )}

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 max-w-sm rounded-lg px-5 py-3 text-sm font-medium text-white shadow-lg ${
            toast.type === "ok" ? "bg-emerald-500" : "bg-red-500"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sell                                                               */
/* ------------------------------------------------------------------ */

function SellTab({
  showToast,
}: {
  showToast: (msg: string, type: "ok" | "err") => void;
}) {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amountPaid, setAmountPaid] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<OfflineSale | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const loadProducts = useCallback(async () => {
    try {
      setProducts(await fetchPosProducts());
    } catch (err) {
      showToast(errorMessage(err, "Gagal memuat produk"), "err");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.sku ?? "").toLowerCase().includes(q),
    );
  }, [products, query]);

  const inCart = (id: string) => cart.find((l) => l.product.id === id)?.quantity ?? 0;

  function addToCart(p: PosProduct) {
    if (inCart(p.id) >= p.stock) {
      showToast(`Stok ${p.name} tinggal ${p.stock}`, "err");
      return;
    }
    setCart((c) =>
      c.some((l) => l.product.id === p.id)
        ? c.map((l) => (l.product.id === p.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [...c, { product: p, quantity: 1, unitPrice: p.price }],
    );
  }

  function setQty(id: string, qty: number) {
    setCart((c) =>
      c.flatMap((l) => {
        if (l.product.id !== id) return [l];
        if (qty <= 0) return [];
        return [{ ...l, quantity: Math.min(qty, l.product.stock) }];
      }),
    );
  }

  // Enter in the search box (or a barcode scanner, which types the SKU and
  // presses Enter) adds the exact SKU match, or the only result.
  function handleSearchEnter() {
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exact = products.find((p) => (p.sku ?? "").toLowerCase() === q);
    const pick = exact ?? (filtered.length === 1 ? filtered[0] : undefined);
    if (pick && pick.stock > 0) {
      addToCart(pick);
      setQuery("");
    }
  }

  const subtotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const paid = method === "cash" ? amountPaid || total : total;
  const change = method === "cash" ? paid - total : 0;
  const discountTooHigh = discount > subtotal;
  const underpaid = method === "cash" && amountPaid > 0 && amountPaid < total;
  const canSave = cart.length > 0 && !discountTooHigh && !underpaid && !saving;

  function resetForm() {
    setCart([]);
    setDiscount(0);
    setMethod("cash");
    setAmountPaid(0);
    setCustomerName("");
    setCustomerPhone("");
    setNote("");
  }

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      const sale = await createOfflineSale({
        items: cart.map((l) => ({
          product_id: l.product.id,
          quantity: l.quantity,
          unit_price: l.unitPrice,
        })),
        discount,
        payment_method: method,
        amount_paid: method === "cash" ? amountPaid : 0,
        customer_name: customerName,
        customer_phone: customerPhone,
        note,
      });
      setDone(sale);
      resetForm();
      loadProducts();
    } catch (err) {
      showToast(errorMessage(err, "Gagal menyimpan penjualan"), "err");
      loadProducts();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
      {/* Products */}
      <div className="flex min-w-0 flex-col gap-4 rounded-xl bg-white p-4 shadow-sm">
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSearchEnter();
            }
          }}
          placeholder="Cari nama / SKU, atau scan barcode..."
          className="w-full rounded-lg border border-gray-200 px-4 py-2.5 text-sm outline-none focus:border-emerald-400"
          autoFocus
        />
        {loading ? (
          <p className="py-12 text-center text-sm text-gray-400">Memuat produk...</p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">
            Produk tidak ditemukan.
          </p>
        ) : (
          <ul className="grid max-h-[70vh] grid-cols-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
            {filtered.map((p) => {
              const left = p.stock - inCart(p.id);
              const disabled = left <= 0;
              const qty = inCart(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => addToCart(p)}
                    className="relative flex w-full items-center gap-3 rounded-lg border border-gray-100 p-2 text-left transition hover:border-emerald-400 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Thumb src={p.image} className="h-16 w-16" />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="line-clamp-2 text-sm font-medium leading-snug text-gray-800">
                        {p.name}
                      </span>
                      <span className="text-[11px] text-gray-400">{p.sku ?? "tanpa SKU"}</span>
                      <div className="mt-0.5 flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-gray-800">
                          {formatRupiah(p.price)}
                        </span>
                        <span className={`text-[11px] ${left <= 0 ? "text-red-500" : "text-gray-500"}`}>
                          {p.stock <= 0 ? "Stok habis" : `Stok ${left}`}
                          {!p.is_active ? " · nonaktif" : ""}
                        </span>
                      </div>
                    </div>
                    {qty > 0 ? (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[11px] font-semibold text-white">
                        {qty}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Cart */}
      <div className="flex flex-col gap-4 self-start rounded-xl bg-white p-4 shadow-sm lg:sticky lg:top-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
          Keranjang
        </h2>
        {cart.length === 0 ? (
          <p className="py-6 text-center text-sm italic text-gray-400">
            Klik produk untuk menambahkan.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-100">
            {cart.map((l) => (
              <li key={l.product.id} className="flex flex-col gap-2 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Thumb src={l.product.image} className="h-10 w-10" />
                    <span className="text-sm font-medium text-gray-700">
                      {l.product.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQty(l.product.id, 0)}
                    className="shrink-0 rounded px-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    aria-label={`Hapus ${l.product.name}`}
                  >
                    ✕
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-gray-200">
                    <button
                      type="button"
                      onClick={() => setQty(l.product.id, l.quantity - 1)}
                      className="px-2.5 py-1 text-gray-500 hover:bg-gray-50"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm">{l.quantity}</span>
                    <button
                      type="button"
                      disabled={l.quantity >= l.product.stock}
                      onClick={() => setQty(l.product.id, l.quantity + 1)}
                      className="px-2.5 py-1 text-gray-500 hover:bg-gray-50 disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-xs text-gray-400">×</span>
                  <RupiahInput
                    value={l.unitPrice}
                    ariaLabel={`Harga satuan ${l.product.name}`}
                    onChange={(v) =>
                      setCart((c) =>
                        c.map((x) =>
                          x.product.id === l.product.id ? { ...x, unitPrice: v } : x,
                        ),
                      )
                    }
                    className="flex-1"
                  />
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">
                    {l.unitPrice !== l.product.price ? (
                      <>
                        harga web{" "}
                        <span className="line-through">
                          {formatRupiah(l.product.price)}
                        </span>
                      </>
                    ) : null}
                  </span>
                  <span className="font-medium text-gray-700">
                    {formatRupiah(l.unitPrice * l.quantity)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 border-t border-gray-100 pt-3 text-sm">
          <div className="flex justify-between text-gray-500">
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-3 text-gray-500">
            <span>Diskon</span>
            <RupiahInput
              value={discount}
              onChange={setDiscount}
              ariaLabel="Diskon total"
              className="w-40"
            />
          </div>
          {discountTooHigh ? (
            <p className="text-right text-xs text-red-500">Diskon melebihi subtotal</p>
          ) : null}
          <div className="flex justify-between text-lg font-bold text-gray-800">
            <span>TOTAL</span>
            <span>{formatRupiah(total)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Pembayaran
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMethod(m.value)}
                className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${
                  method === m.value
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                    : "border-gray-200 text-gray-500 hover:bg-gray-50"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {method === "cash" ? (
            <>
              <div className="flex items-center justify-between gap-3 text-sm text-gray-500">
                <span>Uang diterima</span>
                <RupiahInput
                  value={amountPaid}
                  onChange={setAmountPaid}
                  ariaLabel="Uang diterima"
                  className="w-40"
                />
              </div>
              {underpaid ? (
                <p className="text-right text-xs text-red-500">
                  Kurang {formatRupiah(total - amountPaid)}
                </p>
              ) : (
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Kembali</span>
                  <span className="font-semibold text-gray-800">
                    {formatRupiah(Math.max(0, change))}
                  </span>
                </div>
              )}
              <p className="text-[11px] text-gray-400">
                Kosongkan &quot;uang diterima&quot; jika uangnya pas.
              </p>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Nama pembeli (opsional)"
            maxLength={120}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-400"
          />
          <input
            type="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="No. WhatsApp (opsional), mis. 0812..."
            maxLength={32}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-400"
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan (opsional)"
            rows={2}
            className="resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-400"
          />
        </div>

        <button
          type="button"
          disabled={!canSave}
          onClick={handleSave}
          className="rounded-lg bg-emerald-500 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-40"
        >
          {saving ? "Menyimpan..." : `Simpan Penjualan · ${formatRupiah(total)}`}
        </button>
      </div>

      {done ? (
        <SaleDoneDialog
          sale={done}
          onClose={() => {
            setDone(null);
            searchRef.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}

function SaleDoneDialog({ sale, onClose }: { sale: OfflineSale; onClose: () => void }) {
  const [phone, setPhone] = useState(sale.customer_phone ?? "");
  const digits = toWhatsappDigits(phone);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <div className="text-3xl">✓</div>
          <h3 className="text-lg font-bold text-gray-800">Terjual</h3>
          <p className="text-sm text-gray-500">{sale.sale_number}</p>
          <p className="mt-1 text-xl font-bold text-gray-800">
            {formatRupiah(sale.total)}
          </p>
          {sale.payment_method === "cash" && sale.change_due > 0 ? (
            <p className="text-sm text-gray-500">
              Kembali {formatRupiah(sale.change_due)}
            </p>
          ) : null}
        </div>
        <ReceiptActions sale={sale} phone={phone} setPhone={setPhone} digits={digits} />
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-200 py-2 text-sm text-gray-600 hover:bg-gray-50"
        >
          Penjualan baru
        </button>
      </div>
    </div>
  );
}

function ReceiptActions({
  sale,
  phone,
  setPhone,
  digits,
}: {
  sale: OfflineSale;
  phone: string;
  setPhone: (v: string) => void;
  digits: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <input
        type="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="No. WhatsApp pembeli (opsional)"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-400"
      />
      <a
        href={receiptWhatsappLink(sale, digits)}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg bg-[#25D366] py-2.5 text-center text-sm font-semibold text-white hover:opacity-90"
      >
        Kirim nota via WhatsApp
      </a>
      {!digits ? (
        <p className="text-center text-[11px] text-gray-400">
          Tanpa nomor, WhatsApp akan meminta Anda memilih chat.
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  History                                                            */
/* ------------------------------------------------------------------ */

function HistoryTab({
  showToast,
}: {
  showToast: (msg: string, type: "ok" | "err") => void;
}) {
  const [date, setDate] = useState(todayWib());
  const [day, setDay] = useState<OfflineSaleDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDay(await fetchOfflineSales(date));
    } catch (err) {
      showToast(errorMessage(err, "Gagal memuat riwayat"), "err");
    } finally {
      setLoading(false);
    }
  }, [date, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleVoid(sale: OfflineSale) {
    const reason = window.prompt(
      `Batalkan ${sale.sale_number}? Stok akan dikembalikan.\n\nAlasan pembatalan:`,
    );
    if (reason === null) return;
    if (!reason.trim()) {
      showToast("Alasan pembatalan wajib diisi", "err");
      return;
    }
    try {
      await voidOfflineSale(sale.id, reason.trim());
      showToast(`${sale.sale_number} dibatalkan, stok dikembalikan`, "ok");
      load();
    } catch (err) {
      showToast(errorMessage(err, "Gagal membatalkan"), "err");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-4 shadow-sm">
        <input
          type="date"
          value={date}
          max={todayWib()}
          onChange={(e) => setDate(e.target.value || todayWib())}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        {day ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
            <span>
              <span className="text-gray-400">Transaksi</span> <b>{day.count}</b>
            </span>
            <span>
              <span className="text-gray-400">Total</span>{" "}
              <b>{formatRupiah(day.total)}</b>
            </span>
            {PAYMENT_METHODS.filter((m) => day.by_method[m.value]).map((m) => (
              <span key={m.value} className="text-gray-500">
                {m.label} {formatRupiah(day.by_method[m.value] ?? 0)}
              </span>
            ))}
            {day.voided > 0 ? (
              <span className="text-red-400">{day.voided} dibatalkan</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="rounded-xl bg-white shadow-sm">
        {loading ? (
          <p className="py-12 text-center text-sm text-gray-400">Memuat...</p>
        ) : !day || day.sales.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">
            Belum ada penjualan di tanggal ini.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {day.sales.map((s) => (
              <SaleRow
                key={s.id}
                sale={s}
                open={openId === s.id}
                onToggle={() => setOpenId(openId === s.id ? null : s.id)}
                onVoid={() => handleVoid(s)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SaleRow({
  sale,
  open,
  onToggle,
  onVoid,
}: {
  sale: OfflineSale;
  open: boolean;
  onToggle: () => void;
  onVoid: () => void;
}) {
  const [phone, setPhone] = useState(sale.customer_phone ?? "");
  const isVoid = sale.status === "void";
  const qty = sale.items.reduce((n, it) => n + it.quantity, 0);

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-left hover:bg-gray-50"
      >
        <span className="w-12 text-sm text-gray-400">{timeWib(sale.created_at)}</span>
        <span
          className={`text-sm font-medium ${isVoid ? "text-gray-400 line-through" : "text-gray-700"}`}
        >
          {sale.sale_number}
        </span>
        <span className="text-xs text-gray-400">
          {qty} barang{sale.customer_name ? ` · ${sale.customer_name}` : ""}
        </span>
        <span className="ml-auto flex items-center gap-3">
          {isVoid ? (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-500">
              Dibatalkan
            </span>
          ) : (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-500">
              {paymentLabel(sale.payment_method)}
            </span>
          )}
          <span
            className={`text-sm font-semibold ${isVoid ? "text-gray-400 line-through" : "text-gray-800"}`}
          >
            {formatRupiah(sale.total)}
          </span>
        </span>
      </button>
      {open ? (
        <div className="grid gap-5 border-t border-gray-50 bg-gray-50/50 px-5 py-4 md:grid-cols-[1fr_280px]">
          <div className="flex flex-col gap-2 text-sm">
            {sale.items.map((it, i) => (
              <div key={i} className="flex justify-between gap-3">
                <span className="text-gray-700">
                  {it.product_name}
                  <span className="block text-xs text-gray-400">
                    {it.quantity} × {formatRupiah(it.unit_price)}
                    {it.unit_price !== it.list_price
                      ? ` (harga web ${formatRupiah(it.list_price)})`
                      : ""}
                  </span>
                </span>
                <span className="text-gray-700">{formatRupiah(it.line_total)}</span>
              </div>
            ))}
            <div className="mt-1 border-t border-gray-200 pt-2 text-gray-500">
              {sale.discount > 0 ? (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-{formatRupiah(sale.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between font-semibold text-gray-800">
                <span>Total</span>
                <span>{formatRupiah(sale.total)}</span>
              </div>
              {sale.payment_method === "cash" && sale.change_due > 0 ? (
                <div className="flex justify-between text-xs">
                  <span>Dibayar {formatRupiah(sale.amount_paid)}</span>
                  <span>Kembali {formatRupiah(sale.change_due)}</span>
                </div>
              ) : null}
            </div>
            {sale.note ? (
              <p className="text-xs text-gray-500">Catatan: {sale.note}</p>
            ) : null}
            {isVoid ? (
              <p className="text-xs text-red-500">Dibatalkan: {sale.void_reason}</p>
            ) : null}
          </div>
          {!isVoid ? (
            <div className="flex flex-col gap-3">
              <ReceiptActions
                sale={sale}
                phone={phone}
                setPhone={setPhone}
                digits={toWhatsappDigits(phone)}
              />
              <button
                type="button"
                onClick={onVoid}
                className="rounded-lg border border-red-200 py-2 text-sm text-red-500 hover:bg-red-50"
              >
                Batalkan penjualan
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
