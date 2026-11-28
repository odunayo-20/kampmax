"use client";

import { customerSummary } from "./customers-meta";
import type { VendorCustomerSegment } from "@/types/vendor-customers";
import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";
import type { VendorCustomerCounts } from "@/types/vendor-customers";

interface CustomersHeaderProps {
  counts: VendorCustomerCounts;
  segment: VendorCustomerSegment | "all";
  onSegment: (segment: VendorCustomerSegment | "all") => void;
}

export function CustomersHeader({ counts, segment, onSegment }: CustomersHeaderProps) {
  const summary = customerSummary(counts);
  const tiles: { label: string; value: string; pick: VendorCustomerSegment | "all"; hot?: boolean }[] = [
    { label: "Customers", value: String(summary.total), pick: "all" },
    { label: "Come back", value: summary.comeBackPercent != null ? `${summary.comeBackPercent}%` : "–", pick: "returning" },
    { label: "Gone quiet", value: String(summary.inactive), pick: "inactive", hot: summary.inactive > 0 },
  ];
  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-kampmax-text">
          <Users className="h-5 w-5 text-kampmax-blue" aria-hidden />
          Customers
        </h1>
        <p className="mt-0.5 text-sm text-kampmax-text-secondary">People who have ordered from your store.</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {tiles.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={segment === t.pick}
            onClick={() => onSegment(t.pick)}
            className={t.hot ? "rounded-xl border border-warning-300 bg-warning-50 p-3 text-left" : "rounded-xl border border-kampmax-border bg-white p-3 text-left hover:border-primary-300"}
          >
            <span className={t.hot ? "block text-lg font-bold text-warning-700" : "block text-lg font-bold text-kampmax-text"}>{t.value}</span>
            <span className="block text-xs text-kampmax-text-secondary">{t.label}</span>
          </button>
        ))}
      </div>
      {summary.inactive > 0 && segment !== "inactive" && (
        <Link href="/vendor/promotions/new?template=winback" className="flex items-center justify-between gap-3 rounded-xl border border-warning-200 bg-white p-4 hover:bg-warning-50">
          <span>
            <span className="block text-sm font-semibold text-kampmax-text">
              {summary.inactive === 1 ? "1 customer has" : `${summary.inactive} customers have`} gone quiet
            </span>
            <span className="block text-xs text-kampmax-text-secondary">A small discount is the easiest way to bring them back.</span>
          </span>
          <span className="text-xs font-semibold text-kampmax-blue">Make a promotion</span>
        </Link>
      )}
    </div>
  );
}
