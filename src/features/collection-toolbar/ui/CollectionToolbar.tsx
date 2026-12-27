"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";

import {
  compareFacetOptions,
  FACET_KEYS,
  type FacetKey,
  facetOptionLabel,
  type Product,
  productFacets,
  ProductGrid,
} from "@/entities/product";

import { useLocaleCurrency } from "@/features/locale-currency";

export type SortKey = "featured" | "price-asc" | "price-desc" | "rating";
type StockValue = "in-stock" | "out-of-stock";
// Sidebar groups: the knife facets plus availability, and a category group
// for listings with no knife specs (accessories, search results, …).
type GroupKey = FacetKey | "category" | "stock";

interface CollectionToolbarProps {
  products: Product[];
  perPage?: number;
}

const PER_PAGE_OPTIONS = [12, 24, 48];

const TEXT = {
  en: {
    filter: "Filter",
    clearAll: "Clear all",
    sortBy: "Sort by:",
    products: "products",
    perPage: "/ page",
    showResults: "Show results",
    noMatch: "No products match these filters.",
    groups: {
      shape: "Blade Shape",
      length: "Blade Length",
      steel: "Steel",
      handle: "Handle",
      brand: "Brand",
      material: "Handle Material",
      category: "Category",
      stock: "Availability",
    } satisfies Record<GroupKey, string>,
    stock: { "in-stock": "In stock", "out-of-stock": "Sold out" } satisfies Record<StockValue, string>,
    sort: {
      featured: "Featured",
      "price-asc": "Price: Low to High",
      "price-desc": "Price: High to Low",
      rating: "Top Rated",
    } satisfies Record<SortKey, string>,
  },
  id: {
    filter: "Filter",
    clearAll: "Hapus semua",
    sortBy: "Urutkan:",
    products: "produk",
    perPage: "/ halaman",
    showResults: "Lihat hasil",
    noMatch: "Tidak ada produk yang cocok dengan filter ini.",
    groups: {
      shape: "Bentuk Blade",
      length: "Panjang Blade",
      steel: "Baja",
      handle: "Handle",
      brand: "Merek",
      material: "Material Handle",
      category: "Kategori",
      stock: "Ketersediaan",
    } satisfies Record<GroupKey, string>,
    stock: { "in-stock": "Tersedia", "out-of-stock": "Habis" } satisfies Record<StockValue, string>,
    sort: {
      featured: "Unggulan",
      "price-asc": "Harga: Terendah",
      "price-desc": "Harga: Tertinggi",
      rating: "Rating Tertinggi",
    } satisfies Record<SortKey, string>,
  },
};

// URL param per group, so a filtered listing can be shared and survives the
// back button after opening a product.
const PARAM: Record<GroupKey, string> = {
  shape: "shape",
  length: "length",
  steel: "steel",
  handle: "handle",
  brand: "brand",
  material: "material",
  category: "category",
  stock: "availability",
};

type Selection = Partial<Record<GroupKey, string[]>>;

interface Row {
  product: Product;
  values: Partial<Record<GroupKey, string>>;
}

function readSelectionFromUrl(): Selection {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const out: Selection = {};
  for (const [group, param] of Object.entries(PARAM) as [GroupKey, string][]) {
    const raw = params.get(param);
    if (raw) out[group] = raw.split(",").filter(Boolean);
  }
  return out;
}

function writeSelectionToUrl(selection: Selection) {
  const url = new URL(window.location.href);
  for (const [group, param] of Object.entries(PARAM) as [GroupKey, string][]) {
    const values = selection[group];
    if (values?.length) url.searchParams.set(param, values.join(","));
    else url.searchParams.delete(param);
  }
  window.history.replaceState(window.history.state, "", url.toString());
}

function matches(row: Row, selection: Selection, skip?: GroupKey): boolean {
  for (const [group, values] of Object.entries(selection) as [GroupKey, string[]][]) {
    if (group === skip || !values?.length) continue;
    const value = row.values[group];
    if (!value || !values.includes(value)) return false;
  }
  return true;
}

export function CollectionToolbar({ products, perPage = 12 }: CollectionToolbarProps) {
  const { locale } = useLocaleCurrency();
  const text = TEXT[locale] ?? TEXT.en;

  const [selection, setSelection] = useState<Selection>({});
  const [sort, setSort] = useState<SortKey>("featured");
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(perPage);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Partial<Record<GroupKey, boolean>>>({});

  useEffect(() => {
    setSelection(readSelectionFromUrl());
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const rows: Row[] = useMemo(
    () =>
      products.map((product) => ({
        product,
        values: {
          ...productFacets(product),
          category: product.category || undefined,
          stock: product.badge === "sold-out" ? "out-of-stock" : "in-stock",
        },
      })),
    [products],
  );

  // Which groups to show: every knife facet that has at least one value,
  // the category group only when there are no blade shapes to filter by
  // (it would duplicate "Blade Shape" on knife listings), and availability.
  const groups: GroupKey[] = useMemo(() => {
    const has = (g: GroupKey) => rows.some((r) => r.values[g]);
    const out: GroupKey[] = FACET_KEYS.filter(has);
    const categories = new Set(rows.map((r) => r.values.category).filter(Boolean));
    if (!has("shape") && categories.size > 1) out.unshift("category");
    out.push("stock");
    return out;
  }, [rows]);

  // Options with counts. Counts follow the other groups' selections (OR
  // within a group, AND across groups), like a regular faceted shop filter.
  const options = useMemo(() => {
    const out: Partial<Record<GroupKey, { value: string; count: number }[]>> = {};
    for (const group of groups) {
      const all = new Set<string>();
      const counts = new Map<string, number>();
      for (const row of rows) {
        const value = row.values[group];
        if (!value) continue;
        all.add(value);
        if (matches(row, selection, group)) counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      const sorted = Array.from(all).sort((a, b) =>
        group === "category" || group === "stock"
          ? a.localeCompare(b)
          : compareFacetOptions(group, a, b),
      );
      out[group] = sorted.map((value) => ({ value, count: counts.get(value) ?? 0 }));
    }
    return out;
  }, [groups, rows, selection]);

  const filteredProducts = useMemo(() => {
    const filtered = rows.filter((r) => matches(r, selection)).map((r) => r.product);
    switch (sort) {
      case "price-asc":
        return [...filtered].sort((a, b) => a.price - b.price);
      case "price-desc":
        return [...filtered].sort((a, b) => b.price - a.price);
      case "rating":
        return [...filtered].sort((a, b) => b.rating - a.rating);
      default:
        return filtered;
    }
  }, [rows, selection, sort]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const pagedProducts = filteredProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const updateSelection = useCallback((next: Selection) => {
    setSelection(next);
    setPage(1);
    writeSelectionToUrl(next);
  }, []);

  const toggle = useCallback(
    (group: GroupKey, value: string) => {
      const current = selection[group] ?? [];
      const values = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      updateSelection({ ...selection, [group]: values });
    },
    [selection, updateSelection],
  );

  const optionLabel = (group: GroupKey, value: string) => {
    if (group === "stock") return text.stock[value as StockValue] ?? value;
    if (group === "category") return value;
    return facetOptionLabel(group, value);
  };

  const activeChips = groups.flatMap((group) =>
    (selection[group] ?? []).map((value) => ({ group, value })),
  );

  const filterPanel = (
    <div className="flex flex-col">
      {groups.map((group) => {
        const groupOptions = options[group] ?? [];
        const isCollapsed = collapsed[group] ?? false;
        const selectedCount = selection[group]?.length ?? 0;
        return (
          <div key={group} className="border-t border-border py-4 first:border-t-0 lg:first:border-t">
            <button
              type="button"
              onClick={() => setCollapsed((c) => ({ ...c, [group]: !isCollapsed }))}
              className="flex w-full items-center justify-between text-left text-sm font-semibold text-foreground"
              aria-expanded={!isCollapsed}
            >
              <span>
                {text.groups[group]}
                {selectedCount > 0 && (
                  <span className="ml-2 rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background">
                    {selectedCount}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${isCollapsed ? "" : "rotate-180"}`}
              />
            </button>
            {!isCollapsed && (
              <ul className="mt-3 flex flex-col gap-2.5">
                {groupOptions.map(({ value, count }) => {
                  const checked = selection[group]?.includes(value) ?? false;
                  const disabled = count === 0 && !checked;
                  return (
                    <li key={value}>
                      <label
                        className={`flex cursor-pointer items-center gap-3 text-sm ${
                          disabled ? "cursor-not-allowed opacity-40" : "text-foreground/80 hover:text-foreground"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggle(group, value)}
                          className="h-4 w-4 shrink-0 accent-foreground"
                        />
                        <span>
                          {optionLabel(group, value)}{" "}
                          <span className="text-muted-foreground">({count})</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-y-auto pr-2">
          <div className="flex items-center justify-between pb-4">
            <h2 className="text-base font-bold italic">{text.filter}</h2>
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={() => updateSelection({})}
                className="text-xs text-muted-foreground underline hover:text-foreground"
              >
                {text.clearAll}
              </button>
            )}
          </div>
          {filterPanel}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex items-center gap-2 border border-border px-3 py-2 text-sm font-medium lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {text.filter}
            {activeChips.length > 0 && (
              <span className="rounded-full bg-foreground px-1.5 text-[10px] text-background">
                {activeChips.length}
              </span>
            )}
          </button>
          <span className="hidden text-sm font-semibold lg:inline">
            {filteredProducts.length} {text.products}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold lg:hidden">
              {filteredProducts.length} {text.products}
            </span>
            <label className="flex items-center gap-2 text-sm">
              <span className="hidden font-semibold italic sm:inline">{text.sortBy}</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as SortKey);
                  setPage(1);
                }}
                className="border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-accent"
              >
                {(Object.keys(text.sort) as SortKey[]).map((key) => (
                  <option key={key} value={key}>
                    {text.sort[key]}
                  </option>
                ))}
              </select>
            </label>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="hidden border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-accent sm:block"
            >
              {PER_PAGE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} {text.perPage}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeChips.map(({ group, value }) => (
              <button
                key={`${group}:${value}`}
                type="button"
                onClick={() => toggle(group, value)}
                className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/50"
              >
                <span className="text-muted-foreground">{text.groups[group]}:</span>
                {optionLabel(group, value)}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateSelection({})}
              className="text-xs text-muted-foreground underline hover:text-foreground"
            >
              {text.clearAll}
            </button>
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">{text.noMatch}</p>
        ) : (
          <ProductGrid
            products={pagedProducts}
            columnsClassName="grid-cols-2 md:grid-cols-3 lg:grid-cols-3 2xl:grid-cols-4"
          />
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded border border-border px-3 py-1.5 text-sm disabled:opacity-30"
            >
              ←
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`rounded px-3 py-1.5 text-sm ${
                  p === page
                    ? "bg-foreground font-medium text-background"
                    : "border border-border hover:bg-muted/50"
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded border border-border px-3 py-1.5 text-sm disabled:opacity-30"
            >
              →
            </button>
          </div>
        )}
      </div>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-background shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-base font-bold italic">{text.filter}</h2>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5">{filterPanel}</div>
            <div className="flex gap-3 border-t border-border px-5 py-4">
              <button
                type="button"
                onClick={() => updateSelection({})}
                className="flex-1 border border-border py-2.5 text-sm"
              >
                {text.clearAll}
              </button>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex-1 bg-foreground py-2.5 text-sm font-medium text-background"
              >
                {text.showResults} ({filteredProducts.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
