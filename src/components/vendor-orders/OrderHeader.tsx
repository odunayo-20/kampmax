"use client";

import { cn } from "@/lib/utils";
import { toHandle } from "@/lib/vendor-orders-view";
import type { VendorFulfillmentStatus, VendorOrderCounts } from "@/types/vendor-orders";

interface OrderHeaderProps {
  counts: VendorOrderCounts;
  onPick: (filter: VendorFulfillmentStatus | "all") => void;
}

/** Mobile's three numbers; each one opens its tab. */
export function OrderHeader({ counts, onPick }: OrderHeaderProps) {
  const handle = toHandle(counts);
  const tiles = [
    { label: "To handle", value: handle.total, hot: handle.total > 0, pick: handle.filter },
    { label: "On the way", value: counts.shipped, hot: false, pick: "shipped" as const },
    { label: "Delivered", value: counts.delivered, hot: false, pick: "delivered" as const },
  ];
  return (
    <div className="mb-4">
      <h1 className="text-xl font-bold text-kampmax-text">Orders</h1>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {tiles.map((t) => (
          <button
            key={t.label}
            type="button"
            disabled={!t.pick}
            onClick={() => t.pick && onPick(t.pick)}
            className={cn(
              "rounded-xl border p-4 text-left disabled:cursor-default",
              t.hot ? "border-warning-300 bg-warning-50" : "border-kampmax-border bg-white hover:border-primary-300"
            )}
          >
            <span className={cn("block text-lg font-bold tabular-nums", t.hot ? "text-warning-700" : "text-kampmax-text")}>{t.value.toLocaleString("en-NG")}</span>
            <span className="block text-xs font-medium text-kampmax-text-secondary">{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
