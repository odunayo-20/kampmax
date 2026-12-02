"use client";

import { useMemo, useState } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FreshnessPill } from "@/components/admin/behavior/BehaviorBits";
import { ContentTab, ScreensTab } from "@/components/admin/behavior/ContentScreensTabs";
import { FunnelsTab, OverviewTab } from "@/components/admin/behavior/OverviewFunnelsTabs";
import {
  HealthTab,
  RetentionTab,
  SearchTab,
  SourcesTab,
} from "@/components/admin/behavior/SearchSourcesRetentionHealthTabs";
import { useBehaviorData } from "@/hooks/use-behavior-data";
import { PLATFORM_OPTIONS, RANGE_OPTIONS, freshnessView } from "@/lib/admin/behavior";
import { cn } from "@/lib/utils";
import { behaviorService } from "@/services/admin";
import type { BehaviorFilter, BehaviorPlatform, BehaviorRangePreset } from "@/types/behavior";

type TabKey = "overview" | "funnels" | "content" | "screens" | "search" | "sources" | "retention" | "health";

const TABS: { key: TabKey; label: string; splitsByPlatform: boolean }[] = [
  { key: "overview", label: "Overview", splitsByPlatform: true },
  { key: "funnels", label: "Funnels", splitsByPlatform: true },
  { key: "content", label: "Content", splitsByPlatform: false },
  { key: "screens", label: "Screens & clicks", splitsByPlatform: true },
  { key: "search", label: "Search", splitsByPlatform: false },
  { key: "sources", label: "Sources", splitsByPlatform: true },
  { key: "retention", label: "Retention", splitsByPlatform: false },
  { key: "health", label: "Data health", splitsByPlatform: true },
];

const TODAY: BehaviorFilter = { range: "today", platform: "all" };

export default function AdminBehaviorPage() {
  const [tab, setTab] = useState<TabKey>("overview");
  const [range, setRange] = useState<BehaviorRangePreset>("last30d");
  const [platform, setPlatform] = useState<BehaviorPlatform>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const current = TABS.find((t) => t.key === tab)!;
  const customReady = range !== "custom" || (startDate !== "" && endDate !== "" && startDate <= endDate);

  const filter = useMemo<BehaviorFilter>(
    () => ({ range, platform: current.splitsByPlatform ? platform : "all", startDate, endDate }),
    [range, platform, startDate, endDate, current.splitsByPlatform]
  );

  // Freshness does not depend on the range, so it is read once with the cheapest range.
  const fresh = useBehaviorData(() => behaviorService.overview(TODAY), "freshness");
  const freshness = fresh.data?.freshness;
  const view = freshness ? freshnessView(freshness) : null;

  return (
    <>
      <AdminPageHeader
        title="Behaviour"
        description="What people do in the apps: where they drop off, what they look at, what they search for."
        actions={<FreshnessPill freshness={freshness} />}
      />
      {view?.detail && view.tone !== "success" && (
        <p
          className={cn(
            "mb-4 rounded-lg border px-4 py-2.5 text-xs",
            view.tone === "warning"
              ? "border-amber-300 bg-amber-50 text-amber-800"
              : "border-kampmax-border bg-kampmax-muted/50 text-kampmax-text-secondary"
          )}
        >
          {view.detail}
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Date range" className="inline-flex overflow-hidden rounded-md border border-kampmax-border bg-white text-xs">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.key}
              type="button"
              role="radio"
              aria-checked={range === r.key}
              onClick={() => setRange(r.key)}
              className={cn(
                "h-9 px-3 font-medium transition-colors",
                range === r.key ? "bg-kampmax-navy text-white" : "text-kampmax-text-secondary hover:bg-kampmax-muted/60"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range === "custom" && (
          <div className="flex items-center gap-2 text-xs">
            <input type="date" aria-label="From" value={startDate} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)} className="h-9 rounded-md border border-kampmax-border bg-white px-2" />
            <span className="text-kampmax-text-secondary">to</span>
            <input type="date" aria-label="To" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className="h-9 rounded-md border border-kampmax-border bg-white px-2" />
          </div>
        )}
        <div
          role="radiogroup"
          aria-label="Platform"
          title={current.splitsByPlatform ? undefined : "This tab covers all platforms together"}
          className={cn("inline-flex overflow-hidden rounded-md border border-kampmax-border bg-white text-xs", !current.splitsByPlatform && "opacity-50")}
        >
          {PLATFORM_OPTIONS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={filter.platform === p.key}
              disabled={!current.splitsByPlatform}
              onClick={() => setPlatform(p.key)}
              className={cn(
                "h-9 px-3 font-medium transition-colors",
                filter.platform === p.key ? "bg-kampmax-navy text-white" : "text-kampmax-text-secondary hover:bg-kampmax-muted/60"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div role="tablist" aria-label="Behaviour sections" className="mb-4 flex flex-wrap gap-1 rounded-lg border border-kampmax-border bg-white p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-2 text-xs font-medium transition-colors sm:text-[13px]",
              tab === t.key ? "bg-kampmax-navy text-white shadow-sm" : "text-kampmax-text-secondary hover:bg-kampmax-muted/60 hover:text-kampmax-text"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!customReady ? (
        <p className="rounded-lg border border-dashed border-kampmax-border bg-white px-4 py-10 text-center text-sm text-kampmax-text-secondary">
          Pick a start and an end date (the start must not be after the end).
        </p>
      ) : (
        <div role="tabpanel">
          {tab === "overview" && <OverviewTab filter={filter} />}
          {tab === "funnels" && <FunnelsTab filter={filter} />}
          {tab === "content" && <ContentTab filter={filter} />}
          {tab === "screens" && <ScreensTab filter={filter} />}
          {tab === "search" && <SearchTab filter={filter} />}
          {tab === "sources" && <SourcesTab filter={filter} />}
          {tab === "retention" && <RetentionTab filter={filter} />}
          {tab === "health" && <HealthTab filter={filter} />}
        </div>
      )}
    </>
  );
}
