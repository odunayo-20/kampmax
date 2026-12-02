"use client";

import { useState } from "react";
import { ChartCard } from "@/components/admin/ChartCard";
import { Select } from "@/components/ui/Select";
import { useBehaviorData } from "@/hooks/use-behavior-data";
import {
  CONTENT_SORTS,
  CONTENT_TYPES,
  actionLabel,
  actionRateCaption,
  formatCount,
  formatRate,
  screenLabel,
  shortId,
} from "@/lib/admin/behavior";
import { behaviorService } from "@/services/admin";
import type {
  BehaviorContentItem,
  BehaviorContentSort,
  BehaviorContentType,
  BehaviorFilter,
} from "@/types/behavior";
import { Panel, SimpleTable, TabState, type Column } from "./BehaviorBits";

const MIN_VIEWS = [0, 5, 10, 25, 50, 100];

export function ContentTab({ filter }: { filter: BehaviorFilter }) {
  const [type, setType] = useState<BehaviorContentType>("product");
  const [sort, setSort] = useState<BehaviorContentSort>("views");
  const [minViews, setMinViews] = useState(10);
  const query = { type, sort, minViews, limit: 50 };
  const state = useBehaviorData(
    () => behaviorService.content(filter, query),
    JSON.stringify([filter.range, filter.startDate, filter.endDate, query])
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={type} aria-label="Kind of content" onChange={(e) => setType(e.target.value as BehaviorContentType)} className="h-9 w-auto text-xs">
          {CONTENT_TYPES.map((t) => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </Select>
        <Select value={sort} aria-label="Order" onChange={(e) => setSort(e.target.value as BehaviorContentSort)} className="h-9 w-auto text-xs">
          {CONTENT_SORTS.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </Select>
        <Select value={String(minViews)} aria-label="Minimum views" onChange={(e) => setMinViews(Number(e.target.value))} className="h-9 w-auto text-xs">
          {MIN_VIEWS.map((n) => (
            <option key={n} value={n}>{n === 0 ? "Any number of views" : `At least ${n} views`}</option>
          ))}
        </Select>
      </div>
      <TabState state={state} skeleton="table" empty={(d) => d.items.length === 0 && d.byType.length === 0}>
        {(d) => {
          const actionKeys = [...new Set(d.items.flatMap((i) => Object.keys(i.actions)))].sort();
          const columns: Column<BehaviorContentItem>[] = [
            {
              header: "Item",
              cell: (i) => (
                <span className="block max-w-[260px] truncate font-medium text-kampmax-text" title={i.id}>
                  {i.title ?? shortId(i.id)}
                </span>
              ),
            },
            { header: "Views", numeric: true, cell: (i) => formatCount(i.views) },
            { header: "Visits that viewed", numeric: true, cell: (i) => formatCount(i.viewers) },
            ...actionKeys.map((k) => ({
              header: actionLabel(k),
              numeric: true,
              cell: (i: BehaviorContentItem) => formatCount(i.actions[k] ?? 0),
            })),
            {
              header: "Action rate",
              numeric: true,
              cell: (i) => (d.primaryAction ? formatRate(i.actionRate) : "-"),
            },
          ];
          return (
            <>
              <Panel title="Views by kind of content" subtitle="Across the whole range, whatever filter is chosen above.">
                <ChartCard
                  title="Views"
                  type="hbar"
                  accent="navy"
                  data={d.byType.map((b) => ({
                    label: CONTENT_TYPES.find((t) => t.key === b.type)?.label ?? b.type,
                    value: b.views,
                  }))}
                />
              </Panel>
              <Panel title="Items" subtitle={actionRateCaption(d.primaryAction)}>
                <SimpleTable
                  columns={columns}
                  rows={d.items}
                  rowKey={(i) => i.id}
                  minWidth={620}
                  emptyText={
                    sort === "quiet"
                      ? "Every item with this many views got at least one action."
                      : "No items reach this number of views. Lower the minimum."
                  }
                />
              </Panel>
            </>
          );
        }}
      </TabState>
    </>
  );
}

export function ScreensTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.screens(filter), JSON.stringify(filter));
  return (
    <TabState state={state} skeleton="table" empty={(d) => d.screens.length === 0 && d.clicks.length === 0}>
      {(d) => (
        <>
          <Panel
            title="Screens"
            subtitle="Exits are visits whose last screen was this one. A high exit rate on a screen people should continue from (like the cart) is worth looking at."
          >
            <SimpleTable
              rows={d.screens}
              rowKey={(s) => s.screen}
              columns={[
                { header: "Screen", cell: (s) => <span className="font-medium text-kampmax-text">{screenLabel(s.screen)}</span> },
                { header: "Views", numeric: true, cell: (s) => formatCount(s.views) },
                { header: "Visits", numeric: true, cell: (s) => formatCount(s.sessions) },
                { header: "Exits", numeric: true, cell: (s) => formatCount(s.exits) },
                { header: "Exit rate", numeric: true, cell: (s) => formatRate(s.exitRate) },
              ]}
            />
          </Panel>
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Where people go next" subtitle="The most common moves from one screen to another.">
              <SimpleTable
                rows={d.flows}
                rowKey={(f) => `${f.from}>${f.to}`}
                columns={[
                  { header: "From", cell: (f) => screenLabel(f.from) },
                  { header: "To", cell: (f) => screenLabel(f.to) },
                  { header: "Times", numeric: true, cell: (f) => formatCount(f.count) },
                ]}
              />
            </Panel>
            <Panel title="Most tapped buttons" subtitle="Only buttons the app reports by name.">
              <SimpleTable
                rows={d.clicks}
                rowKey={(c) => `${c.screen}/${c.element}`}
                columns={[
                  { header: "Button", cell: (c) => <span className="font-medium text-kampmax-text">{c.element}</span> },
                  { header: "On screen", cell: (c) => screenLabel(c.screen) },
                  { header: "Taps", numeric: true, cell: (c) => formatCount(c.clicks) },
                  { header: "Visits", numeric: true, cell: (c) => formatCount(c.sessions) },
                ]}
              />
            </Panel>
          </div>
        </>
      )}
    </TabState>
  );
}
