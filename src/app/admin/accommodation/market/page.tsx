"use client";

import { useState } from "react";
import { cn, formatNaira, formatDate } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { Pagination } from "@/components/admin/Pagination";
import { useAccommodationMarket, useAdminBoosts } from "@/hooks/admin/use-admin-accommodation";
import { MARKET_PRESSURE_TEXT, type MarketPressure } from "@/types/accommodation";

const TONE: Record<MarketPressure, string> = {
  NO_SUPPLY: "bg-red-50 text-red-800",
  SHORT: "bg-amber-50 text-amber-800",
  BALANCED: "bg-emerald-50 text-emerald-800",
  PLENTY: "bg-blue-50 text-blue-800",
  QUIET: "bg-kampmax-muted text-kampmax-text-secondary",
};

const th = "px-3 py-2 text-left text-xs font-semibold text-kampmax-text-secondary";
const td = "px-3 py-2 text-sm text-kampmax-text";

/** Where students cannot find a room and where rooms sit empty, campus by campus, and who paid to be promoted. */
export default function AdminAccommodationMarketPage() {
  const market = useAccommodationMarket();
  const [page, setPage] = useState(1);
  const boosts = useAdminBoosts({ page, pageSize: 10 });

  return (
    <>
      <AdminPageHeader
        title="Market"
        description="Live listings against what students ask for in the last 30 days. Where rooms are scarce, recruit agents; where they are plentiful, there is nothing to fix."
      />

      <section aria-label="Supply and demand" className="mb-6 overflow-x-auto rounded-lg border border-kampmax-border bg-white">
        {market.isPending ? (
          <div className="p-4">
            <LoadingSkeleton variant="table" rows={4} />
          </div>
        ) : market.isError ? (
          <ErrorState onRetry={() => void market.refetch()} />
        ) : market.data.length === 0 ? (
          <EmptyState title="Nothing yet" message="Campuses appear here once they have listings, enquiries or people looking for a roommate." />
        ) : (
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-kampmax-border">
              <tr>
                <th className={th}>Campus</th>
                <th className={th}>Live listings</th>
                <th className={th}>Typical rent a month</th>
                <th className={th}>Enquiries (30 days)</th>
                <th className={th}>Per listing</th>
                <th className={th}>Saves</th>
                <th className={th}>Roommate cards</th>
                <th className={th}>Promoted</th>
                <th className={th}>Read</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kampmax-border">
              {market.data.map((r) => (
                <tr key={r.campusId}>
                  <td className={cn(td, "font-medium")}>{r.campus}</td>
                  <td className={td}>{r.liveListings}</td>
                  <td className={td}>{r.medianMonthlyRent === null ? "–" : formatNaira(r.medianMonthlyRent)}</td>
                  <td className={td}>{r.enquiries30}</td>
                  <td className={td}>{r.enquiriesPerListing ?? "–"}</td>
                  <td className={td}>{r.saves30}</td>
                  <td className={td}>{r.roommateSeekers}</td>
                  <td className={td}>{r.promotedNow}</td>
                  <td className={td}>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", TONE[r.pressure])}>{MARKET_PRESSURE_TEXT[r.pressure]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-label="Promotions">
        <h2 className="mb-2 text-sm font-semibold text-kampmax-text">Promotions</h2>
        {boosts.isPending ? (
          <LoadingSkeleton variant="table" rows={3} />
        ) : boosts.isError ? (
          <ErrorState onRetry={() => void boosts.refetch()} />
        ) : (
          <>
            <p className="mb-2 text-sm text-kampmax-text-secondary">
              {boosts.data.totals.paid} paid · {formatNaira(boosts.data.totals.revenue)} taken · {boosts.data.totals.runningNow} running now
            </p>
            {boosts.data.items.length === 0 ? (
              <EmptyState title="No promotions" message="Promotions agents pay for are listed here. Switch them on in Settings." />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-kampmax-border bg-white">
                <table className="w-full min-w-[680px]">
                  <thead className="border-b border-kampmax-border">
                    <tr>
                      <th className={th}>Listing</th>
                      <th className={th}>Agent</th>
                      <th className={th}>Campus</th>
                      <th className={th}>Paid</th>
                      <th className={th}>Runs until</th>
                      <th className={th}>Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kampmax-border">
                    {boosts.data.items.map((b) => (
                      <tr key={b.id}>
                        <td className={cn(td, "font-medium")}>{b.listingTitle ?? "Removed listing"}</td>
                        <td className={td}>{b.agentName ?? "–"}</td>
                        <td className={td}>{b.campus ?? "–"}</td>
                        <td className={td}>{b.paidAt ? `${formatNaira(b.amount)} · ${formatDate(b.paidAt)}` : "Not paid"}</td>
                        <td className={td}>{b.endsAt ? formatDate(b.endsAt) : "–"}</td>
                        <td className={td}>{b.running ? "Running" : b.status === "ACTIVE" ? "Ended" : b.status === "FAILED" ? "Failed" : "Waiting for payment"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={boosts.data.page} pageSize={boosts.data.pageSize} total={boosts.data.total} totalPages={boosts.data.totalPages} onPageChange={setPage} unitLabel="promotions" />
          </>
        )}
      </section>
    </>
  );
}
