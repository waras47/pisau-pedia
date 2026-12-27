import { type Product, type ProductSpec } from "./product.types";

// Filter sidebar facets for the storefront listing. Product specs are
// free-text rows typed by admins ("wa handle", "Wa Handle", "WA handle",
// "Curly Wood with Ebony Ferule", "High Speed Steel (HSS)", …), so every
// facet normalises the raw value into a small set of canonical options.

export type FacetKey = "shape" | "length" | "steel" | "handle" | "brand" | "material";

export const FACET_KEYS: readonly FacetKey[] = [
  "shape",
  "length",
  "steel",
  "handle",
  "brand",
  "material",
];

function findSpec(specs: ProductSpec[] | undefined, labels: string[]): string | undefined {
  if (!specs) return undefined;
  const wanted = labels.map((l) => l.toLowerCase());
  for (const label of wanted) {
    const hit = specs.find((s) => s.label.trim().toLowerCase() === label);
    const value = hit?.value.trim();
    if (value && value !== "-") return value;
  }
  return undefined;
}

function titleCase(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

type Rule = [RegExp, string];

function firstRule(value: string, rules: Rule[]): string | undefined {
  return rules.find(([re]) => re.test(value))?.[1];
}

const SHAPE_RULES: Rule[] = [
  [/k[\s-]?tip/i, "K-Tip Gyuto"],
  [/ko[\s-]?bunka/i, "Ko-Bunka"],
  [/big\s*bunka/i, "Big Bunka"],
  [/bunka/i, "Bunka"],
  [/gyuto|chef/i, "Gyuto"],
  [/petty|paring/i, "Petty"],
  [/santoku/i, "Santoku"],
  [/sujihiki|slicer/i, "Slicer / Sujihiki"],
  [/yanagiba/i, "Yanagiba"],
  [/honesuki|boning/i, "Honesuki"],
  [/deba/i, "Deba"],
  [/sakimaru/i, "Sakimaru"],
  [/kiritsuke/i, "Kiritsuke"],
  [/nakiri/i, "Nakiri"],
  [/hakata/i, "Hakata"],
  [/taiwan|tuna/i, "Taiwan Tuna"],
  [/butcher/i, "Butcher"],
  [/bushcraft|outdoor|camping/i, "Bushcraft / Outdoor"],
  [/bread/i, "Bread Knife"],
];

function shapeOf(p: Product): string | undefined {
  const raw = findSpec(p.specs, ["Blade Shape", "Shape"]);
  if (!raw) return undefined;
  return firstRule(raw, SHAPE_RULES) ?? titleCase(raw);
}

export const LENGTH_BUCKETS = [
  { value: "lt150", label: "< 150 mm", max: 149 },
  { value: "150-179", label: "150 – 179 mm", max: 179 },
  { value: "180-209", label: "180 – 209 mm", max: 209 },
  { value: "210-239", label: "210 – 239 mm", max: 239 },
  { value: "240+", label: "240 mm +", max: Infinity },
] as const;

function lengthOf(p: Product): string | undefined {
  const raw = findSpec(p.specs, ["Blade Length"]);
  const mm = raw ? parseFloat(raw.replace(",", ".")) : NaN;
  if (!Number.isFinite(mm) || mm <= 0) return undefined;
  return LENGTH_BUCKETS.find((b) => mm <= b.max)?.value;
}

const STEEL_RULES: Rule[] = [
  [/damascus|cumai/i, "Damascus"],
  [/\bhss\b|high\s*speed/i, "High Speed Steel (HSS)"],
  [/n\s*690/i, "N690 Cobalt"],
  [/n\s*695/i, "N695"],
  [/\bvg[\s-]?10\b/i, "VG-10"],
  [/aogami|blue\s*steel/i, "Aogami (Blue)"],
  [/shirogami|white\s*steel/i, "Shirogami (White)"],
  [/carbon/i, "Carbon Steel"],
  [/stainless/i, "Stainless Steel"],
];

function steelOf(p: Product): string | undefined {
  const raw = [findSpec(p.specs, ["Steel Type", "Steel"]), findSpec(p.specs, ["Blade Material"])]
    .filter(Boolean)
    .join(" ");
  if (!raw) return undefined;
  const fromSpec = firstRule(raw, STEEL_RULES);
  if (fromSpec) return fromSpec;
  // "Mono steel" describes construction, not the alloy — the product name
  // often says which one it is ("Honesuki 155mm Carbon Steel").
  const fromName = firstRule(p.name, STEEL_RULES);
  if (fromName) return fromName;
  return /mono/i.test(raw) ? "Mono Steel" : titleCase(raw);
}

function handleOf(p: Product): string | undefined {
  const raw = findSpec(p.specs, ["Handle Type", "Handle"]);
  if (!raw) return undefined;
  if (/hybrid/i.test(raw)) return "Hybrid Handle";
  if (/full\s*tang|western|yo[\s-]?handle/i.test(raw)) return "Western / Full Tang";
  if (/\bwa\b|japanese|octagon/i.test(raw)) return "Wa (Japanese) Handle";
  return titleCase(raw);
}

function brandOf(p: Product): string | undefined {
  const maker = p.maker?.trim();
  return maker ? maker : undefined;
}

const MATERIAL_KEYWORDS: Rule[] = [
  [/curly/i, "Curly Wood"],
  [/ebony/i, "Ebony"],
  [/teak/i, "Teakwood"],
  [/ambo[iy]na|ambo[iy]a/i, "Amboina"],
  [/r[eo]+sewood|sono/i, "Rosewood"],
  [/micarta/i, "Micarta"],
  [/wenge/i, "Wenge"],
  [/cherry/i, "Cherry Wood"],
  [/beech/i, "Beech Wood"],
  [/walnut/i, "Walnut"],
  [/maple/i, "Maple"],
  [/\bg[\s-]?10\b/i, "G10"],
  [/resin|acrylic/i, "Resin"],
  [/horn/i, "Buffalo Horn"],
];

// The main handle material is whichever known material is mentioned first:
// "Curly Wood with Ebony Ferule" → Curly Wood, "Ebony with Buffalo Horn
// Ferule" → Ebony.
function materialOf(p: Product): string | undefined {
  const raw = findSpec(p.specs, ["Handle Materials", "Handle Material"]);
  if (!raw) return undefined;
  let best: { index: number; label: string } | undefined;
  for (const [re, label] of MATERIAL_KEYWORDS) {
    const index = raw.search(re);
    if (index >= 0 && (!best || index < best.index)) best = { index, label };
  }
  return best?.label ?? titleCase(raw);
}

const EXTRACTORS: Record<FacetKey, (p: Product) => string | undefined> = {
  shape: shapeOf,
  length: lengthOf,
  steel: steelOf,
  handle: handleOf,
  brand: brandOf,
  material: materialOf,
};

export type ProductFacets = Partial<Record<FacetKey, string>>;

export function productFacets(p: Product): ProductFacets {
  const out: ProductFacets = {};
  for (const key of FACET_KEYS) {
    const value = EXTRACTORS[key](p);
    if (value) out[key] = value;
  }
  return out;
}

export function facetOptionLabel(key: FacetKey, value: string): string {
  if (key === "length") return LENGTH_BUCKETS.find((b) => b.value === value)?.label ?? value;
  return value;
}

/** Sort order for a facet's options: length buckets in size order, the rest alphabetical. */
export function compareFacetOptions(key: FacetKey, a: string, b: string): number {
  if (key === "length") {
    const ia = LENGTH_BUCKETS.findIndex((x) => x.value === a);
    const ib = LENGTH_BUCKETS.findIndex((x) => x.value === b);
    return ia - ib;
  }
  return a.localeCompare(b);
}
