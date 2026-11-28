/**
 * The seller's analytics, read the same way as the mobile app's (mobile lib/vendor-analytics): typed responses, the
 * period words, the fulfilment rate and average order (none when there is nothing to divide), and the one-line read
 * of the sales chart. Pure.
 */

export type AnalyticsPeriod = "7d" | "30d" | "90d" | "all";

export const ANALYTICS_PERIODS: { id: AnalyticsPeriod; label: string }[] = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "all", label: "All time" },
];

export const periodWords = (p: AnalyticsPeriod): string =>
  p === "all" ? "all time" : `the last ${p === "7d" ? "7" : p === "30d" ? "30" : "90"} days`;

export interface DailySales {
  date: string;
  sales: number;
}

export interface VendorSales {
  totalOrders: number;
  completedOrders: number;
  totalSales: number;
  dailySales: DailySales[];
}

export interface CampusOrders {
  campusId: string | null;
  campusName: string;
  count: number;
}

export interface ProductStock {
  id: string;
  name: string;
  price: number;
  stockQuantity: number;
  status: string;
}

export interface ProductsOverview {
  total: number;
  active: number;
  outOfStock: number;
  products: ProductStock[];
}

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function salesFrom(raw: unknown): VendorSales {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const daily = Array.isArray(r.dailySales) ? r.dailySales : [];
  return {
    totalOrders: n(r.totalOrders),
    completedOrders: n(r.completedOrders),
    totalSales: n(r.totalSales),
    dailySales: daily.flatMap((d) => {
      const x = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
      return typeof x.date === "string" ? [{ date: x.date, sales: n(x.sales) }] : [];
    }),
  };
}

/** The earnings endpoint answers with a number or { deliveredOrderValue }. */
export function earningsFrom(raw: unknown): number {
  if (typeof raw === "number") return raw;
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return n(r.deliveredOrderValue ?? r.total ?? r.earnings);
}

export function campusesFrom(raw: unknown): CampusOrders[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => {
    const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    const count = n(x.count);
    return count > 0 ? [{ campusId: typeof x.campusId === "string" ? x.campusId : null, campusName: typeof x.campusName === "string" && x.campusName ? x.campusName : "No campus given", count }] : [];
  });
}

export function productsFrom(raw: unknown): ProductsOverview {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(r.products) ? r.products : [];
  return {
    total: n(r.total),
    active: n(r.active),
    outOfStock: n(r.outOfStock),
    products: list.flatMap((p) => {
      const x = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
      return typeof x.id === "string" ? [{ id: x.id, name: typeof x.name === "string" ? x.name : "", price: n(x.price), stockQuantity: n(x.stockQuantity), status: typeof x.status === "string" ? x.status : "" }] : [];
    }),
  };
}

/** Delivered out of all orders, as a whole percent; null when there are no orders to count. */
export function fulfillmentRate(totalOrders: number, completedOrders: number): number | null {
  if (totalOrders <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((completedOrders / totalOrders) * 100)));
}

/** Earned divided by delivered orders; null when nothing was delivered. */
export function averageOrder(earned: number, completedOrders: number): number | null {
  if (earned <= 0 || completedOrders <= 0) return null;
  return Math.round(earned / completedOrders);
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
const compact = (v: number) => (v >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : v >= 1000 ? `₦${Math.round(v / 1000)}k` : `₦${Math.round(v)}`);

/** "Best day: 12 Nov, ₦45k. You sold on 6 days." Null when nothing sold. */
export function salesInsight(daily: readonly DailySales[]): string | null {
  let best: DailySales | null = null;
  for (const d of daily) if (d.sales > 0 && (!best || d.sales > best.sales)) best = d;
  if (!best) return null;
  const days = daily.filter((d) => d.sales > 0).length;
  return `Best day: ${shortDate(best.date)}, ${compact(best.sales)}. You sold on ${days} ${days === 1 ? "day" : "days"}.`;
}

export const compactNaira = compact;
export const dayLabel = shortDate;

/** The products that need a look first: lowest stock, up to five. -1 (no limit) goes last. */
export function stockCheck(products: readonly ProductStock[]): ProductStock[] {
  const rank = (p: ProductStock) => (p.stockQuantity < 0 ? Number.MAX_SAFE_INTEGER : p.stockQuantity);
  return [...products].sort((a, b) => rank(a) - rank(b)).slice(0, 5);
}

/** Order states in the mobile app's words (the same as the orders list). */
export const ORDER_STATUS_WORDS: Record<string, string> = {
  PENDING: "New", CONFIRMED: "Accepted", PROCESSING: "Preparing", SHIPPED: "On the way", DELIVERED: "Delivered", CANCELLED: "Cancelled", REFUNDED: "Refunded",
};
