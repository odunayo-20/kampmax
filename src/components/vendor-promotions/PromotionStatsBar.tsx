"use client";

import type { VendorPromotionStatus } from "@/types/vendor-promotions";

interface PromotionStatsBarProps {
  stats: { active: number; scheduled: number; totalUsage: number };
  onPick: (status: VendorPromotionStatus | "all") => void;
}

/** The mobile app's three numbers; each one opens its tab. */
export function PromotionStatsBar({ stats, onPick }: PromotionStatsBarProps) {
  const tiles = [
    { label: "Running", value: stats.active, pick: "active" as const },
    { label: "Scheduled", value: stats.scheduled, pick: "scheduled" as const },
    { label: "Redeemed", value: stats.totalUsage, pick: "all" as const },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((t) => (
        <button key={t.label} type="button" onClick={() => onPick(t.pick)} className="rounded-xl border border-kampmax-border bg-white p-4 text-left hover:border-primary-300">
          <span className="block text-lg font-bold text-kampmax-text">{t.value.toLocaleString("en-NG")}</span>
          <span className="block text-xs text-kampmax-text-secondary">{t.label}</span>
        </button>
      ))}
    </div>
  );
}
