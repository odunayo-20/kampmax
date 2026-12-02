"use client";

import type { ReactNode } from "react";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { TableShell, cellCls } from "@/components/admin/analytics/analytics-tables";
import type { BehaviorDataState } from "@/hooks/use-behavior-data";
import { freshnessView } from "@/lib/admin/behavior";
import { cn } from "@/lib/utils";
import type { BehaviorFreshness } from "@/types/behavior";

/**
 * One place for every tab's loading, error and empty states.
 * `empty` decides when a loaded answer means "nothing happened in this range".
 */
export function TabState<T>({
  state,
  empty,
  skeleton = "cards",
  children,
}: {
  state: BehaviorDataState<T>;
  empty?: (data: T) => boolean;
  skeleton?: "cards" | "table";
  children: (data: T) => ReactNode;
}) {
  const { data, loading, error, reload } = state;
  if (!data) {
    if (error) {
      return <ErrorState title="Couldn't load this tab" message={error} onRetry={reload} />;
    }
    return <LoadingSkeleton variant={skeleton} rows={skeleton === "cards" ? 4 : 6} />;
  }
  return (
    <div className={cn("space-y-4 transition-opacity", loading && "opacity-60")} aria-busy={loading}>
      {error && (
        <ErrorState compact title="Couldn't refresh" message={error} onRetry={reload} />
      )}
      {empty?.(data) ? (
        <EmptyState
          title="No data in this range yet"
          message="Try a longer range, or check Data health to see whether the apps are sending events."
        />
      ) : (
        children(data)
      )}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-2">
        <h3 className="text-sm font-semibold text-kampmax-text">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-kampmax-text-secondary">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export interface Column<R> {
  header: string;
  /** Right-align numbers. */
  numeric?: boolean;
  cell: (row: R) => ReactNode;
  style?: (row: R) => React.CSSProperties | undefined;
}

/** A plain table on the shared analytics TableShell. */
export function SimpleTable<R>({
  columns,
  rows,
  rowKey,
  minWidth = 560,
  emptyText = "Nothing to show in this range.",
}: {
  columns: Column<R>[];
  rows: R[];
  rowKey: (row: R) => string;
  minWidth?: number;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-kampmax-border bg-white px-4 py-6 text-center text-sm text-kampmax-text-secondary">
        {emptyText}
      </p>
    );
  }
  return (
    <TableShell head={columns.map((c) => c.header)} minWidth={minWidth}>
      {rows.map((row) => (
        <tr key={rowKey(row)}>
          {columns.map((c, i) => (
            <td
              key={c.header}
              className={cn(cellCls, i === 0 && "px-4", c.numeric && "text-right")}
              style={c.style?.(row)}
            >
              {c.cell(row)}
            </td>
          ))}
        </tr>
      ))}
    </TableShell>
  );
}

export function FreshnessPill({ freshness }: { freshness: BehaviorFreshness | undefined }) {
  if (!freshness) return null;
  const view = freshnessView(freshness);
  const tone = {
    success: "border-kampmax-success/30 bg-kampmax-success/10 text-kampmax-success",
    warning: "border-amber-300 bg-amber-50 text-amber-700",
    neutral: "border-kampmax-border bg-kampmax-muted/60 text-kampmax-text-secondary",
  }[view.tone];
  return (
    <span
      title={view.detail}
      className={cn("inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium", tone)}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {view.label}
    </span>
  );
}
