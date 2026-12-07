/**
 * Store contact details shown in the footer, the floating WhatsApp button,
 * the Contact page, checkout and the refund policy. Edited in
 * admin → Konten Website → "Kontak & Alamat Toko" (site content key below).
 */
export const STORE_CONTACT_KEY = "store_contact";

export interface StoreContact {
  /** Full street address, shown as typed. */
  address: string;
  /** Google Maps link for the address (optional). */
  maps_url: string;
  /** WhatsApp number as it should be displayed, e.g. "0855-9991-117". */
  whatsapp: string;
  /** Phone number for calls, as displayed; empty = same as WhatsApp. */
  phone: string;
  email: string;
  /** Opening hours, e.g. "Senin - Sabtu, 09:00 - 17:00 WIB". */
  hours: string;
}

/** Used for any field the admin has not filled in yet. */
export const DEFAULT_STORE_CONTACT: StoreContact = {
  address:
    "Jl Baru No 84 RT 06 RW 06, Jl Raya Hankam, Jati Murni, Pondok Melati, Kota Bekasi, Jawa Barat 17431, Indonesia",
  maps_url: "https://maps.app.goo.gl/DhrwhjL1G37aC5f38",
  whatsapp: "0855-9991-117",
  phone: "",
  email: "pisaupedia@gmail.com",
  hours: "Senin - Sabtu, 09:00 - 17:00 WIB",
};

/**
 * Nothing saved yet → the defaults. Once saved, blank fields fall back to
 * the defaults, except the Maps link and phone, which may be left empty on
 * purpose (a new address shouldn't keep pointing at the old map pin).
 */
export function normalizeStoreContact(value: unknown): StoreContact {
  if (!value || typeof value !== "object") return { ...DEFAULT_STORE_CONTACT };
  const v = value as Partial<Record<keyof StoreContact, unknown>>;
  const text = (key: keyof StoreContact) => (typeof v[key] === "string" ? (v[key] as string).trim() : "");
  const pick = (key: keyof StoreContact) => text(key) || DEFAULT_STORE_CONTACT[key];
  const mapsUrl = text("maps_url");
  return {
    address: pick("address"),
    maps_url: /^https?:\/\//i.test(mapsUrl) ? mapsUrl : "",
    whatsapp: toWhatsappDigits(pick("whatsapp")) ? pick("whatsapp") : DEFAULT_STORE_CONTACT.whatsapp,
    phone: text("phone"),
    email: pick("email"),
    hours: pick("hours"),
  };
}

/**
 * International digits for wa.me / tel: links — "0855-9991-117",
 * "+62 855 9991 117" and "628559991117" all become "628559991117".
 * Returns "" when the input can't be a phone number.
 */
export function toWhatsappDigits(input: string): string {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  return digits.length >= 9 && digits.length <= 15 ? digits : "";
}

export function whatsappLink(contact: StoreContact, message?: string): string {
  const base = `https://wa.me/${toWhatsappDigits(contact.whatsapp)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Number shown for phone calls (falls back to the WhatsApp number). */
export function phoneDisplay(contact: StoreContact): string {
  return contact.phone || contact.whatsapp;
}

export function phoneLink(contact: StoreContact): string {
  return `tel:+${toWhatsappDigits(phoneDisplay(contact)) || toWhatsappDigits(contact.whatsapp)}`;
}
