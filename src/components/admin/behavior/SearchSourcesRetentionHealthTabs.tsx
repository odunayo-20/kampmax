"use client";

import { StatCard } from "@/components/admin/StatCard";
import { cn } from "@/lib/utils";
import { useBehaviorData } from "@/hooks/use-behavior-data";
import {
  formatCount,
  formatRate,
  outcomeLabel,
  outcomeNeedsAttention,
  retentionShade,
  dayLabel,
  screenLabel,
  sourceLabel,
} from "@/lib/admin/behavior";
import { behaviorService } from "@/services/admin";
import type { BehaviorFilter, BehaviorSearchRow } from "@/types/behavior";
import { Panel, SimpleTable, TabState, type Column } from "./BehaviorBits";

const key = (f: BehaviorFilter) => JSON.stringify(f);

const searchColumns: Column<BehaviorSearchRow>[] = [
  { header: "Search", cell: (r) => <span className="font-medium text-kampmax-text">{r.q}</span> },
  { header: "Times", numeric: true, cell: (r) => formatCount(r.searches) },
  { header: "No results", numeric: true, cell: (r) => formatCount(r.zeroResults) },
  { header: "Result taps", numeric: true, cell: (r) => formatCount(r.clicks) },
];

export function SearchTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.search(filter), key(filter));
  return (
    <TabState state={state} skeleton="table" empty={(d) => d.totals.searches === 0}>
      {(d) => (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Searches" value={formatCount(d.totals.searches)} tone="blue" />
            <StatCard label="Found nothing" value={formatRate(d.totals.zeroResultRate)} tone="warning" hint="of all searches" />
            <StatCard label="Led to a tap on a result" value={formatRate(d.totals.clickRate)} tone="success" hint="of all searches" />
          </div>
          <Panel title="Top searches" subtitle="Words are tidied to lower case. Searches that looked like an email, phone number or link are counted but their words are not kept.">
            <SimpleTable columns={searchColumns} rows={d.top} rowKey={(r) => r.q} />
          </Panel>
          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Found nothing" subtitle="What people want that the app could not show. Stock it, or add the words people use.">
              <SimpleTable columns={searchColumns} rows={d.zeroResults} rowKey={(r) => r.q} />
            </Panel>
            <Panel title="Results shown, nobody tapped" subtitle="Searched at least 3 times and no result was opened. The results may not match the words.">
              <SimpleTable columns={searchColumns} rows={d.noClick} rowKey={(r) => r.q} />
            </Panel>
          </div>
        </>
      )}
    </TabState>
  );
}

export function SourcesTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.sources(filter), key(filter));
  return (
    <TabState
      state={state}
      skeleton="table"
      empty={(d) => d.sources.length === 0 && d.landing.length === 0 && d.referrers.length === 0}
    >
      {(d) => (
        <>
          <Panel
            title="Where visits come from"
            subtitle="A visit counts as converted when, in the same visit, the person paid, applied, hired, booked, bought a ticket, sent an enquiry or finished signing up."
          >
            <SimpleTable
              rows={d.sources}
              rowKey={(s) => s.source}
              columns={[
                { header: "Came from", cell: (s) => <span className="font-medium text-kampmax-text">{sourceLabel(s.source)}</span> },
                { header: "Visits", numeric: true, cell: (s) => formatCount(s.sessions) },
                { header: "Converted", numeric: true, cell: (s) => formatCount(s.converted) },
                { header: "Conversion rate", numeric: true, cell: (s) => formatRate(s.conversionRate) },
              ]}
            />
          </Panel>
          <p className="text-xs text-kampmax-text-secondary">
            The two tables below are the website only, whatever platform is chosen above, and count only
            visitors who accepted tracking.
          </p>
          {d.landing.length === 0 && d.referrers.length === 0 ? (
            <p className="rounded-lg border border-dashed border-kampmax-border bg-white px-4 py-6 text-center text-sm text-kampmax-text-secondary">
              No website visits in this range yet.
            </p>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              <Panel title="Website landing pages" subtitle="The first page of each website visit.">
                <SimpleTable
                  rows={d.landing}
                  rowKey={(l) => l.page}
                  columns={[
                    { header: "Page", cell: (l) => <span className="font-medium text-kampmax-text">{screenLabel(l.page)}</span> },
                    { header: "Visits", numeric: true, cell: (l) => formatCount(l.sessions) },
                    { header: "Converted", numeric: true, cell: (l) => formatCount(l.converted) },
                    { header: "Rate", numeric: true, cell: (l) => formatRate(l.conversionRate) },
                  ]}
                />
              </Panel>
              <Panel title="Websites sending visitors" subtitle="Other websites that linked to Kampmax.">
                <SimpleTable
                  rows={d.referrers}
                  rowKey={(r) => r.host}
                  columns={[
                    { header: "Website", cell: (r) => <span className="font-medium text-kampmax-text">{r.host}</span> },
                    { header: "Visits", numeric: true, cell: (r) => formatCount(r.sessions) },
                  ]}
                />
              </Panel>
            </div>
          )}
        </>
      )}
    </TabState>
  );
}

export function RetentionTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.retention(filter), key(filter));
  return (
    <TabState state={state} skeleton="table" empty={(d) => d.cohorts.length === 0}>
      {(d) => (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Back the next day" value={formatRate(d.averages.d1)} tone="blue" hint="of new signed-in people" />
            <StatCard label="Back after 7 days" value={formatRate(d.averages.d7)} tone="success" hint="of new signed-in people" />
            <StatCard label="Back after 30 days" value={formatRate(d.averages.d30)} tone="gold" hint="of new signed-in people" />
          </div>
          <Panel
            title="By first day seen"
            subtitle={'Each row is the people first seen on that day. "-" means that many days have not passed yet. Only signed-in people are followed.'}
          >
            <SimpleTable
              rows={d.cohorts}
              rowKey={(c) => c.day}
              columns={[
                { header: "First seen", cell: (c) => dayLabel(c.day) },
                { header: "People", numeric: true, cell: (c) => formatCount(c.size) },
                ...(["d1", "d7", "d30"] as const).map((k) => ({
                  header: { d1: "Day 1", d7: "Day 7", d30: "Day 30" }[k],
                  numeric: true,
                  cell: (c: (typeof d.cohorts)[number]) => formatRate(c[k]),
                  style: (c: (typeof d.cohorts)[number]) => ({ backgroundColor: retentionShade(c[k]) }),
                })),
              ]}
            />
          </Panel>
        </>
      )}
    </TabState>
  );
}

export function HealthTab({ filter }: { filter: BehaviorFilter }) {
  const state = useBehaviorData(() => behaviorService.health(filter), key(filter));
  return (
    <TabState
      state={state}
      skeleton="table"
      empty={(d) => d.ingest.length === 0 && d.volume.length === 0 && d.errors.length === 0}
    >
      {(d) => {
        const total = d.ingest.reduce((n, i) => n + i.count, 0);
        return (
          <>
            <p className="rounded-lg border border-kampmax-border bg-white px-4 py-3 text-xs text-kampmax-text-secondary">
              Individual events are kept for {d.rawRetentionDays} days, then removed. The daily summaries
              behind every other tab are kept for good.
            </p>
            <Panel title="Errors reported by the apps" subtitle="Crashes and failed requests, grouped by where they happened.">
              <SimpleTable
                rows={d.errors}
                rowKey={(e) => `${e.name}/${e.place}/${e.detail}`}
                emptyText="No errors reported in this range."
                columns={[
                  { header: "Kind", cell: (e) => (e.name === "app_error" ? "App error" : "Request failed") },
                  { header: "Where", cell: (e) => <span className="font-medium text-kampmax-text">{screenLabel(e.place)}</span> },
                  { header: "Detail", cell: (e) => e.detail || "-" },
                  { header: "Times", numeric: true, cell: (e) => formatCount(e.events) },
                  { header: "Visits hit", numeric: true, cell: (e) => formatCount(e.sessions) },
                ]}
              />
            </Panel>
            <div className="grid gap-4 xl:grid-cols-2">
              <Panel title="What happened to incoming events" subtitle="Anything marked in amber means data was lost or an app sends something the server does not understand.">
                <SimpleTable
                  rows={d.ingest}
                  rowKey={(i) => i.outcome}
                  columns={[
                    {
                      header: "Outcome",
                      cell: (i) => (
                        <span className={cn(outcomeNeedsAttention(i.outcome) && "font-medium text-amber-700")}>
                          {outcomeLabel(i.outcome)}
                        </span>
                      ),
                    },
                    { header: "Events", numeric: true, cell: (i) => formatCount(i.count) },
                    { header: "Share", numeric: true, cell: (i) => formatRate(total > 0 ? Math.round((i.count / total) * 1000) / 10 : 0) },
                  ]}
                />
              </Panel>
              <Panel title="Events by name" subtitle="Staff activity is left out.">
                <SimpleTable
                  rows={d.volume}
                  rowKey={(v) => v.name}
                  columns={[
                    { header: "Event", cell: (v) => <span className="font-mono text-xs">{v.name}</span> },
                    { header: "Count", numeric: true, cell: (v) => formatCount(v.events) },
                  ]}
                />
              </Panel>
            </div>
          </>
        );
      }}
    </TabState>
  );
}
