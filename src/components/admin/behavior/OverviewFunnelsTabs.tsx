"use client";

import { Activity, MousePointerClick, Users } from "lucide-react";
import { ChartCard } from "@/components/admin/ChartCard";
import { StatCard } from "@/components/admin/StatCard";
import { useBehaviorData } from "@/hooks/use-behavior-data";
import { biggestDropText, dayLabel, formatCount, formatRate, percentChange, platformLabel } from "@/lib/admin/behavior";
import { behaviorService } from "@/services/admin";
import type { BehaviorFilter } from "@/types/behavior";
import { TabState } from "./BehaviorBits";

const keyOf = (f: BehaviorFilter) => JSON.stringify(f);

export function OverviewTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.overview(filter), keyOf(filter));
  return (
    <TabState state={state} empty={(d) => d.totals.sessions === 0 && d.totals.events === 0}>
      {(d) => {
        const prev = d.totals.previous;
        const days = d.series.map((s) => ({ label: dayLabel(s.day), value: s.sessions }));
        const people = d.series.map((s) => ({ label: dayLabel(s.day), value: s.users }));
        return (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatCard
                label="Sessions"
                value={formatCount(d.totals.sessions)}
                icon={Activity}
                tone="blue"
                deltaPct={percentChange(d.totals.sessions, prev.sessions)}
                deltaLabel="vs the period before"
                hint="A session is one visit to the app"
              />
              <StatCard
                label="Active people per day (average)"
                value={formatCount(d.totals.avgDailyUsers)}
                icon={Users}
                tone="success"
                deltaPct={percentChange(d.totals.avgDailyUsers, prev.avgDailyUsers)}
                deltaLabel="vs the period before"
                hint="Signed-in people only"
              />
              <StatCard
                label="Events"
                value={formatCount(d.totals.events)}
                icon={MousePointerClick}
                deltaPct={percentChange(d.totals.events, prev.events)}
                deltaLabel="vs the period before"
                hint="Screen views, taps, searches and so on"
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard title="Sessions per day" type="bar" data={days} accent="blue" height={180} />
              <ChartCard title="Signed-in people per day" type="line" data={people} accent="navy" height={180} />
            </div>
            <ChartCard
              title="Sessions by platform"
              type="hbar"
              accent="gold"
              data={d.platforms.map((p) => ({ label: platformLabel(p.platform), value: p.sessions }))}
            />
          </>
        );
      }}
    </TabState>
  );
}

export function FunnelsTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.funnels(filter), keyOf(filter));
  return (
    <TabState state={state} empty={(d) => d.funnels.every((f) => (f.steps[0]?.sessions ?? 0) === 0)}>
      {(d) => (
        <>
          <p className="text-xs text-kampmax-text-secondary">
            Each bar is the number of visits that reached that step, in order, on the same day. A visit that
            did the steps out of order is not counted.
          </p>
          <div className="grid gap-4 xl:grid-cols-2">
            {d.funnels.map((f) => {
              const started = f.steps[0]?.sessions ?? 0;
              const drop = biggestDropText(f.steps, f.biggestDropStep);
              return (
                <section key={f.key} className="rounded-lg border border-kampmax-border bg-white p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-kampmax-text">{f.label}</h3>
                    <p className="text-xs text-kampmax-text-secondary">
                      <span className="text-sm font-semibold tabular-nums text-kampmax-text">
                        {formatRate(f.conversion)}
                      </span>{" "}
                      finished
                      {f.previousConversion > 0 || started > 0 ? (
                        <> · {formatRate(f.previousConversion)} in the period before</>
                      ) : null}
                    </p>
                  </div>
                  {started === 0 ? (
                    <p className="mt-3 text-sm text-kampmax-text-secondary">No one started this in the range.</p>
                  ) : (
                    <ol className="mt-3 space-y-3">
                      {f.steps.map((s, i) => (
                        <li key={s.label}>
                          <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                            <span className="min-w-0 truncate font-medium text-kampmax-text">{s.label}</span>
                            <span className="shrink-0 tabular-nums text-kampmax-text-secondary">
                              {formatCount(s.sessions)}
                              {i > 0 && ` · ${formatRate(s.fromPrevious)} of the step before · ${formatRate(s.fromStart)} of start`}
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-sm bg-kampmax-muted">
                            <div
                              className="h-full rounded-sm bg-kampmax-blue"
                              style={{ width: `${Math.max(Math.min(s.fromStart, 100), s.sessions > 0 ? 2 : 0)}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                  {drop && started > 0 && (
                    <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{drop}</p>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </TabState>
  );
}
