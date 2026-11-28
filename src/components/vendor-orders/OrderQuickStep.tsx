"use client";

import { useState } from "react";
import { useVendorOrderTransition } from "@/hooks/use-vendor-orders";
import { orderChangeError, quickStep } from "@/lib/vendor-orders-view";
import type { VendorOrder } from "@/types/vendor-orders";

/** The row's next step in one tap (accept, start preparing, send), as on the mobile order cards. */
export function OrderQuickStep({ order }: { order: VendorOrder }) {
  const step = quickStep(order);
  const move = useVendorOrderTransition(order.id);
  const [error, setError] = useState<string | null>(null);
  if (!step) return null;
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={move.isPending}
        onClick={() => {
          setError(null);
          move.mutate({ action: step.key }, { onError: (e) => setError(orderChangeError(e)) });
        }}
        className="rounded-md bg-primary-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
      >
        {move.isPending ? "Saving…" : step.label}
      </button>
      {error && <span role="alert" className="max-w-[200px] text-right text-[11px] text-error-600">{error}</span>}
    </span>
  );
}
