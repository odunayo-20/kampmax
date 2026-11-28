"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MapPin, RefreshCw } from "lucide-react";
import {
  fetchVendorAnalytics,
  fetchVendorCampusOrdersAnalytics,
  fetchVendorEarningsAnalytics,
  fetchVendorOrderStatusCounts,
  fetchVendorProductsAnalytics,
  fetchVendorSalesAnalytics,
} from "@/services/vendor-dashboard-api";
import {
  ANALYTICS_PERIODS,
  averageOrder,
  compactNaira,
  dayLabel,
  fulfillmentRate,
  ORDER_STATUS_WORDS,
  periodWords,
  salesInsight,
  stockCheck,
  type AnalyticsPeriod,
} from "@/lib/vendor-analytics";
import { stockText } from "@/lib/vendor-products-view";
import { formatNaira } from "@/lib/utils";

const KEY = ["vendor-analytics"] as const;

/**
 * How the store is doing, the same sections as the mobile app: what it earned in the chosen period, sales by day,
 * where orders stand, where buyers are, and what to restock. Every number comes from the server; nothing is guessed.
 */
export default function VendorAnalyticsPage() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");

  const overviewQ = useQuery({ queryKey: [...KEY, "overview"], queryFn: fetchVendorAnalytics });
  const salesQ = useQuery({ queryKey: [...KEY, "sales", period], queryFn: () => fetchVendorSalesAnalytics(period), placeholderData: keepPreviousData });
  const earningsQ = useQuery({ queryKey: [...KEY, "earnings", period], queryFn: () => fetchVendorEarningsAnalytics(period), placeholderData: keepPreviousData });
  const statusQ = useQuery({ queryKey: [...KEY, "status"], queryFn: fetchVendorOrderStatusCounts });
  const campusQ = useQuery({ queryKey: [...KEY, "campus"], queryFn: fetchVendorCampusOrdersAnalytics });
  const productsQ = useQuery({ queryKey: [...KEY, "products"], queryFn: fetchVendorProductsAnalytics });
  const all = [overviewQ, salesQ, earningsQ, statusQ, campusQ, productsQ];

  const sales = salesQ.data;
  const overview = overviewQ.data?.overview;
  const earned = earningsQ.data ?? sales?.totalSales ?? 0;
  const totalOrders = sales?.totalOrders ?? overview?.totalOrders ?? 0;
  const completedOrders = sales?.completedOrders ?? overview?.completedOrders ?? 0;
  const rate = fulfillmentRate(totalOrders, completedOrders);
  const average = averageOrder(earned, completedOrders);
  const daily = (sales?.dailySales ?? []).slice(-10);
  const peak = Math.max(1, ...daily.map((d) => d.sales));
  const insight = salesInsight(sales?.dailySales ?? []);
  const statuses = (statusQ.data ?? []).filter((s) => Number(s.count) > 0).sort((a, b) => Number(b.count) - Number(a.count));
  const statusTotal = Math.max(1, statuses.reduce((t, s) => t + Number(s.count), 0));
  const campuses = campusQ.data ?? [];
  const campusTotal = Math.max(1, campuses.reduce((t, c) => t + c.count, 0));
  const lowStock = stockCheck(productsQ.data?.products ?? []);
  const failed = all.every((q) => q.isError);
  const firstLoad = all.some((q) => q.isPending) && !all.some((q) => q.data !== undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold text-kampmax-text">Analytics</h1>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Period" className="inline-flex rounded-lg border border-kampmax-border bg-white p-1 text-xs font-semibold">
            {ANALYTICS_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={period === p.id}
                onClick={() => setPeriod(p.id)}
                className={period === p.id ? "rounded-md bg-primary-600 px-3 py-1.5 text-white" : "rounded-md px-3 py-1.5 text-kampmax-text-secondary hover:bg-neutral-50"}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => all.forEach((q) => void q.refetch())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-kampmax-border bg-white px-3 py-1.5 text-xs font-semibold text-kampmax-text hover:bg-neutral-50"
          >
            <RefreshCw className={all.some((q) => q.isFetching) ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} aria-hidden />
            Refresh
          </button>
        </div>
      </div>

      {failed && (
        <div role="alert" className="rounded-xl border border-error-200 bg-error-50 p-4 text-sm text-error-700">
          We couldn&apos;t load your analytics. Check your connection and try again.
        </div>
      )}

      {firstLoad ? (
        <div className="h-64 animate-pulse rounded-xl bg-neutral-100" aria-hidden />
      ) : (
        <>
          {/* What the period earned, and the three numbers behind it */}
          <section className="rounded-xl bg-primary-600 p-5 text-white">
            <p className="text-xs font-semibold text-primary-100">You earned · {periodWords(period)}</p>
            <p className="mt-1 text-3xl font-bold">{formatNaira(earned)}</p>
            <p className="mt-1 text-xs text-primary-100">From orders marked delivered.</p>
            <dl className="mt-4 grid grid-cols-3 gap-3">
              {[
                ["Orders", String(totalOrders)],
                ["Delivered", rate === null ? "–" : `${rate}%`],
                ["Average order", average === null ? "–" : compactNaira(average)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-white/10 p-3">
                  <dt className="text-xs text-primary-100">{label}</dt>
                  <dd className="text-lg font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-xl border border-kampmax-border bg-white p-5">
            <h2 className="text-sm font-bold text-kampmax-text">Sales by day</h2>
            {daily.length === 0 ? (
              <p className="mt-3 text-sm text-kampmax-text-secondary">No sales in this period yet. They show up here as orders are delivered.</p>
            ) : (
              <>
                <p className="mt-0.5 text-xs text-kampmax-text-secondary">The last 10 days with sales data.</p>
                <div className="mt-4 flex h-40 items-end gap-2" role="img" aria-label={insight ?? "Sales by day"}>
                  {daily.map((d) => (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-[10px] text-kampmax-text-secondary">{d.sales > 0 ? compactNaira(d.sales) : ""}</span>
                      <div className="w-full rounded-t bg-primary-500" style={{ height: `${Math.max(2, (d.sales / peak) * 100)}%` }} />
                      <span className="text-[10px] text-kampmax-text-secondary">{dayLabel(d.date).split(" ")[0]}</span>
                    </div>
                  ))}
                </div>
                {insight && <p className="mt-3 text-xs text-kampmax-text-secondary">{insight}</p>}
              </>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-kampmax-border bg-white p-5">
              <h2 className="text-sm font-bold text-kampmax-text">Where your orders are</h2>
              {statuses.length === 0 ? (
                <p className="mt-3 text-sm text-kampmax-text-secondary">No orders yet.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {statuses.map((s) => {
                    const pct = Math.round((Number(s.count) / statusTotal) * 100);
                    return (
                      <li key={s.status}>
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-kampmax-text">{ORDER_STATUS_WORDS[s.status] ?? s.status}</span>
                          <span className="text-kampmax-text-secondary">{s.count} · {pct}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-100">
                          <div className={s.status === "DELIVERED" ? "h-full rounded-full bg-success-500" : "h-full rounded-full bg-primary-500"} style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 text-[11px] text-kampmax-text-secondary">All time.</p>
            </section>

            <section className="rounded-xl border border-kampmax-border bg-white p-5">
              <h2 className="text-sm font-bold text-kampmax-text">Where buyers are</h2>
              {campuses.length === 0 ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-kampmax-text-secondary">
                  <MapPin className="h-4 w-4" aria-hidden /> Campuses show up here once you have orders.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {campuses.map((c) => {
                    const pct = Math.round((c.count / campusTotal) * 100);
                    return (
                      <li key={c.campusId ?? c.campusName}>
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-kampmax-text">{c.campusName}</span>
                          <span className="text-kampmax-text-secondary">{c.count} {c.count === 1 ? "order" : "orders"} · {pct}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-neutral-100">
                          <div className="h-full rounded-full bg-primary-500" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-kampmax-border bg-white p-5">
            <h2 className="text-sm font-bold text-kampmax-text">Stock check</h2>
            <p className="mt-0.5 text-xs text-kampmax-text-secondary">The products that need a look first.</p>
            {lowStock.length === 0 ? (
              <p className="mt-3 text-sm text-kampmax-text-secondary">No products yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-kampmax-border">
                {lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-medium text-kampmax-text">{p.name || "Untitled product"}</span>
                    <span className="shrink-0 text-xs text-kampmax-text-secondary">
                      {formatNaira(p.price)} · {stockText(p.stockQuantity).text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
