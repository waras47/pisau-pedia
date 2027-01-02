import { parseLatLng } from "@/shared/lib/coordinates";

/** Site content key edited in admin → Konten Website → "Peta Penjualan Dunia". */
export const SALES_MAP_KEY = "sales_map";

/** One place a knife was sold to, as the admin enters it. */
export interface SalesMapLocation {
  city: string;
  country: string;
  /** "lat, lng" as pasted from Google Maps. */
  coords: string;
}

export interface SalesMapSetting {
  locations: SalesMapLocation[];
}

export interface SalesMapPoint {
  city: string;
  country: string;
  lat: number;
  lng: number;
}

/** Keeps only locations with valid coordinates; names are trimmed. */
export function toSalesMapPoints(value: unknown): SalesMapPoint[] {
  const list = (value as Partial<SalesMapSetting> | undefined)?.locations;
  if (!Array.isArray(list)) return [];
  return list.flatMap((loc) => {
    const ll = parseLatLng(loc?.coords);
    if (!ll) return [];
    return [{ city: (loc.city ?? "").trim(), country: (loc.country ?? "").trim(), ...ll }];
  });
}

/** Workshop in Bekasi — where every arc starts. */
export const ORIGIN = { lat: -6.27, lng: 106.97 };
