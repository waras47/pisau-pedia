// Client-safe exports. Server code imports getStoreContact from
// "@/entities/store-contact/api/get-store-contact".
export {
  DEFAULT_STORE_CONTACT,
  normalizeStoreContact,
  phoneDisplay,
  phoneLink,
  STORE_CONTACT_KEY,
  type StoreContact,
  toWhatsappDigits,
  whatsappLink,
} from "./model/store-contact";
export { StoreContactProvider, useStoreContact } from "./model/StoreContactProvider";
