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

// ---- one product's page --------------------------------------------------------------------

/** What each state means, in the mobile app's words. "inactive" is a draft; "rejected" is SUSPENDED by Kampmax. */
export function productStatusHint(status: ProductPublishStatus, soldOut: boolean): string {
  if ((status === "active") && soldOut) return "Sold out. Add stock and buyers can order it again.";
  switch (status) {
    case "active": return "Buyers can see and buy this now.";
    case "pending_review": return "Kampmax is reviewing this listing.";
    case "rejected": return "Hidden from buyers by Kampmax.";
    case "archived": return "Put away. Restore it to work on it again.";
    default: return "Only you can see this. Publish it when it is ready.";
  }
}

export type ProductAction = "publish" | "hide" | "restore" | "archive" | "delete";

/** What can be done to a product in this state, main step first (the mobile app's productActions). */
export function productActions(status: ProductPublishStatus): ProductAction[] {
  switch (status) {
    case "active": return ["hide", "archive", "delete"];
    case "archived": return ["restore", "delete"];
    case "pending_review":
    case "rejected": return ["archive", "delete"];
    default: return ["publish", "archive", "delete"];
  }
}

/** Every step that hides or removes a product is asked about first, in plain words. */
export const PRODUCT_CONFIRM: Record<"hide" | "archive" | "delete", { title: (name: string) => string; body: string; confirm: string }> = {
  hide: { title: (n) => `Hide "${n}"?`, body: "It stops showing in your store and in search. Open orders are not affected. You can publish it again.", confirm: "Hide it" },
  archive: { title: (n) => `Archive "${n}"?`, body: "It is hidden from buyers and moves to your archive. Open orders are not affected. You can restore it later.", confirm: "Archive" },
  delete: { title: (n) => `Delete "${n}"?`, body: "It is removed for good, with its photos and details. This can't be undone.", confirm: "Delete" },
};

export const PRODUCT_ACTION_LABEL: Record<ProductAction, string> = {
  publish: "Publish",
  hide: "Hide from store",
  restore: "Restore as draft",
  archive: "Archive",
  delete: "Delete",
};

export interface ProductSales {
  unitsSold: number;
  orders: number;
  revenue: number;
  last30Days: { units: number; revenue: number };
  inProgressUnits: number;
  savedBy: number;
  lastSoldAt: string | null;
}

/** The sentence under the sales numbers. Honest when there is nothing yet. */
export function salesNote(s: ProductSales, ago: (iso: string) => string): string {
  if (s.unitsSold > 0 && s.lastSoldAt) return `Last sold ${ago(s.lastSoldAt)}.`;
  if (s.inProgressUnits > 0) return "Your first sale is on its way. It counts once the buyer has it.";
  if (s.savedBy > 0) return `${s.savedBy === 1 ? "1 person has" : `${s.savedBy} people have`} saved this. A small discount can turn saves into sales.`;
  return "No sales yet. Clear photos and a fair price help a new product sell.";
}

/** What the seller keeps on one sale before platform fees, from the cost they entered. Null when there is no cost. */
export function marginOf(price: number, cost: number | null | undefined): { amount: number; percent: number } | null {
  if (cost == null || !(price > 0)) return null;
  return { amount: price - cost, percent: Math.round(((price - cost) / price) * 100) };
}
