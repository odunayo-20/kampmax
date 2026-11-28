/**
 * How the seller's product list reads, the same as the mobile app's (mobile lib/vendor-products and
 * vendor-products-view): the real store states as filters, one stock rule with plain words, and when a quick
 * top-up is offered. Pure.
 */

import type { ProductPublishStatus } from "@/types";

/** A list filter: a store state, "sold_out" (the backend's OUT_OF_STOCK), or everything. */
export type ProductListFilter = Exclude<ProductPublishStatus, "inactive"> | "sold_out" | "all";

/** The filters in the mobile app's order and words. "Inactive" is not one: it is stored as a draft. */
export const PRODUCT_LIST_FILTERS: { id: ProductListFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Live" },
  { id: "draft", label: "Draft" },
  { id: "sold_out", label: "Sold out" },
  { id: "pending_review", label: "In review" },
  { id: "rejected", label: "Suspended" },
  { id: "archived", label: "Archived" },
];

/** The filters worth a chip: All, the one being viewed, and any state that has products in it. */
export function visibleFilters(counts: Partial<Record<ProductListFilter, number>> | undefined, current: ProductListFilter) {
  return PRODUCT_LIST_FILTERS.filter((f) => f.id === "all" || f.id === current || !counts || (counts[f.id] ?? 0) > 0);
}

/** The filter a link asks for: `?status=live|draft|sold_out|…`. Null when none or unknown. */
export function filterFromParams(params: { get: (k: string) => string | null }): ProductListFilter | null {
  const s = params.get("status");
  if (s === "live") return "active";
  return PRODUCT_LIST_FILTERS.some((f) => f.id === s) ? (s as ProductListFilter) : null;
}

export type StockLevel = "ok" | "low" | "out" | "unlimited";

/** A stock of -1 (or none) means no limit; 0 is sold out; at or under the threshold is low. */
export function stockLevel(stock: number | null | undefined, threshold = 5): StockLevel {
  if (stock == null || stock < 0) return "unlimited";
  if (stock === 0) return "out";
  return stock <= threshold ? "low" : "ok";
}

/** "No limit", "Sold out", "Only 3 left", "12 in stock". */
export function stockText(stock: number | null | undefined, threshold = 5): { text: string; level: StockLevel } {
  const level = stockLevel(stock, threshold);
  const n = (stock ?? 0).toLocaleString("en-NG");
  if (level === "unlimited") return { text: "No limit", level };
  if (level === "out") return { text: "Sold out", level };
  if (level === "low") return { text: `Only ${n} left`, level };
  return { text: `${n} in stock`, level };
}

/** The top-up buttons for a low or sold-out product that can still be sold; null otherwise. */
export function quickRestockOffer(p: { publishedStatus?: ProductPublishStatus; stock?: number | null; lowStockThreshold?: number }): number[] | null {
  const status = p.publishedStatus ?? "active";
  if (status !== "active" && status !== "draft" && status !== "inactive") return null;
  const level = stockLevel(p.stock, p.lowStockThreshold ?? 5);
  return level === "low" || level === "out" ? [5, 10] : null;
}
