import type { MapRegion } from "./world-map-data";

/** Dot colour per world region (matte tones, drawn at 50% opacity). Southeast Asia is split out of Asia. */
export const REGION_COLORS: Record<MapRegion, string> = {
  northAmerica: "#B8645C", // merah lembut (Amerika Utara, Tengah, Karibia)
  southAmerica: "#C9A84A", // kuning
  europe: "#5B7DB1", // biru
  asia: "#5E9A72", // hijau
  southeastAsia: "#C98440", // orange
  africa: "#7A5A42", // coklat
  oceania: "#9A9EA6", // abu netral
};

export const REGION_LABELS: Record<MapRegion, string> = {
  northAmerica: "Amerika Utara & Tengah",
  southAmerica: "Amerika Selatan",
  europe: "Eropa",
  asia: "Asia",
  southeastAsia: "Asia Tenggara",
  africa: "Afrika",
  oceania: "Oseania",
};
