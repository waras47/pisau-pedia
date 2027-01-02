/**
 * Reads a latitude/longitude pair from what an admin pastes:
 * "35.6762, 139.6503" (Google Maps right-click → copy), "35.6762 139.6503",
 * or a Google Maps link containing "@35.6762,139.6503" or "q=35.6762,139.6503".
 * Returns null when it isn't a valid coordinate.
 */
export function parseLatLng(input: string | null | undefined): { lat: number; lng: number } | null {
  if (!input) return null;
  const text = input.trim();
  const fromUrl = text.match(/[@=](-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  const plain = text.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  const m = fromUrl ?? plain;
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
