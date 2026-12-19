export interface CityMatch {
  name: string;
  country: string;
  /** "lat, lng" — the format SalesMapLocation.coords expects. */
  coords: string;
}

type CityRow = readonly [string, string, number, number];

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

let cache: Promise<{ rows: CityRow[]; keys: string[] }> | null = null;

// ~130 KB of city data: only fetched the first time the admin types a city.
function load() {
  cache ??= import("./cities-data").then(({ CITIES }) => ({
    rows: CITIES as CityRow[],
    keys: CITIES.map((c) => fold(c[0])),
  }));
  return cache;
}

let regionNames: Intl.DisplayNames | null = null;
function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["id"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Cities whose name starts with the query first, then names containing it;
 * each group keeps the data order (largest city first). A trailing country,
 * e.g. "Medan, Indonesia" or "Medan Indonesia", narrows the result.
 */
export async function searchCities(query: string, limit = 8): Promise<CityMatch[]> {
  const q = fold(query);
  if (q.length < 2) return [];
  const { rows, keys } = await load();

  const starts: number[] = [];
  const contains: number[] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    if (k.startsWith(q)) starts.push(i);
    else if (k.includes(q)) contains.push(i);
  }
  let hits = [...starts, ...contains];

  // "city, country" form: retry on the part before the comma, filter by country text.
  if (hits.length === 0 && /[,]/.test(q)) {
    const [cityPart = "", countryPart = ""] = q.split(",").map((s) => s.trim());
    if (cityPart.length >= 2) {
      hits = rows
        .map((r, i) => i)
        .filter((i) => keys[i]!.startsWith(cityPart) && fold(countryName(rows[i]![1])).includes(countryPart));
    }
  }

  return hits.slice(0, limit).map((i) => {
    const [name, cc, lat, lng] = rows[i]!;
    return { name, country: countryName(cc), coords: `${lat}, ${lng}` };
  });
}
