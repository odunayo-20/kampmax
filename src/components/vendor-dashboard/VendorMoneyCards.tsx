"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useFinancialOverview } from "@/hooks/use-vendor-financials";
import { latestPaymentLine } from "@/lib/hub-common";
import { formatNaira } from "@/lib/utils";

/** Money first, as on the mobile seller hub: what can be paid out, what is on its way, and the latest movement. */
export function VendorMoneyCards() {
  const { data, isPending, isError } = useFinancialOverview();
  const earned = data?.cards.find((c) => c.key === "earned")?.value;
  const held = data?.escrow.buckets[0];
  const latest = data
    ? latestPaymentLine(
        data.recentTransactions.map((t) => ({ status: t.status, direction: t.sign, amount: t.amount, description: t.description })),
        formatNaira
      )
    : null;
  const figure = (n: number | undefined) => (isPending ? "…" : isError || n === undefined ? "Unavailable" : formatNaira(n));

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/vendor/financials" className="rounded-xl bg-primary-600 p-5 text-white hover:bg-primary-700">
          <p className="text-xs font-semibold text-primary-100">Available</p>
          <p className="mt-1 text-2xl font-bold">{figure(data?.available)}</p>
          <p className="mt-1 text-xs text-primary-100">{earned !== undefined ? `Earned ${formatNaira(earned)}` : "Paid out after delivery"}</p>
          <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">
            Withdraw <ArrowRight className="h-4 w-4" aria-hidden />
          </p>
        </Link>
        <Link href="/vendor/financials" className="rounded-xl border border-kampmax-border bg-white p-5 hover:border-primary-300">
          <p className="text-xs font-semibold text-kampmax-text-secondary">On the way</p>
          <p className="mt-1 text-2xl font-bold text-kampmax-text">{figure(held?.total)}</p>
          <p className="mt-1 text-xs text-kampmax-text-secondary">
            {held ? `${held.count} ${held.count === 1 ? "order" : "orders"} in progress` : "Paid out after delivery"}
          </p>
        </Link>
      </div>
      {latest && (
        <Link href="/vendor/financials" className="block rounded-xl border border-kampmax-border bg-white px-4 py-3 text-sm text-kampmax-text hover:bg-neutral-50">
          {latest}
        </Link>
      )}
    </div>
  );
}
