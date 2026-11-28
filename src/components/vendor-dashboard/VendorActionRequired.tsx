"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useVendorActionRequired } from "@/hooks/use-vendor-dashboard";
import type { ActionRequiredItem } from "@/types/vendor-dashboard";

export function VendorActionRequired() {
  const { data = [], isPending: loading, isError } = useVendorActionRequired();
  // Low stock has its own card with the fix in place; the gentle verification nudge is part of the next step.
  const items = data.filter((a) => a.id !== "low-stock" && a.priority !== "low");

  return (
    <div className="rounded-xl border border-kampmax-border bg-white p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-kampmax-text">
        <AlertTriangle className="h-4 w-4 text-warning-600" aria-hidden /> Needs you now
      </h3>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-neutral-100" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-error-700">Couldn't load your action items.</p>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-kampmax-text-secondary">
          <CheckCircle2 className="h-4 w-4 text-success-600" aria-hidden /> You&apos;re all caught up. Nothing needs you right now.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-kampmax-border p-3">
              <p className="text-sm font-medium text-kampmax-text">{item.title}</p>
              <p className="mt-0.5 text-xs text-kampmax-text-secondary">{item.description}</p>
              <Link
                href={item.href}
                className="mt-2 inline-block rounded-md bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600"
              >
                {item.actionLabel}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
