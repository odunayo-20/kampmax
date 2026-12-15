"use client";

import { useState } from "react";
import { cn, timeAgo } from "@/lib/utils";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { Pagination } from "@/components/admin/Pagination";
import { useAdminRoommateReports, useResolveRoommateReport } from "@/hooks/admin/use-admin-accommodation";
import { useAdminSession } from "@/lib/admin/admin-auth-context";
import { canAdminPerform } from "@/lib/admin/permissions";
import {
  REPORT_STATUS_LABELS,
  RESOLUTION_MAX,
  RESOLUTION_MIN,
  ROOMMATE_REPORT_REASON_LABELS,
  type AdminRoommateReport,
  type ReportStatus,
} from "@/types/accommodation";

const PAGE_SIZE = 15;
const TABS: ReportStatus[] = ["OPEN", "RESOLVED", "DISMISSED"];
const buttonClass =
  "inline-flex h-7 items-center rounded-md border border-kampmax-border bg-white px-2.5 text-xs font-medium text-kampmax-text transition-colors hover:bg-kampmax-muted/60 disabled:opacity-50";

/** Reports of roommate cards: read the card, then remove it for good or dismiss the report. */
export default function AdminRoommateReportsPage() {
  const { admin } = useAdminSession();
  const canModerate = admin ? canAdminPerform(admin, "accommodation", "moderateListings") : false;
  const [tab, setTab] = useState<ReportStatus>("OPEN");
  const [page, setPage] = useState(1);
  const { data, isPending, isError, refetch } = useAdminRoommateReports({ status: tab, page, pageSize: PAGE_SIZE });
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <>
      <AdminPageHeader
        title="Roommate reports"
        description="People tell us when a roommate card has contact details, asks for money, harasses or is fake. Removing a card is permanent: its owner cannot open it again."
      />
      {notice && (
        <p role="status" className="mb-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      <div role="tablist" aria-label="Report status" className="mb-4 flex flex-wrap gap-1 border-b border-kampmax-border">
        {TABS.map((status) => (
          <button
            key={status}
            role="tab"
            type="button"
            aria-selected={tab === status}
            onClick={() => {
              setTab(status);
              setPage(1);
            }}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
              tab === status ? "border-kampmax-blue text-kampmax-blue" : "border-transparent text-kampmax-text-secondary hover:text-kampmax-text"
            )}
          >
            {REPORT_STATUS_LABELS[status]}
          </button>
        ))}
      </div>

      {isPending ? (
        <LoadingSkeleton variant="table" rows={4} />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState title={tab === "OPEN" ? "No open reports" : "Nothing here"} message="Reports of roommate cards appear here, oldest first." />
      ) : (
        <>
          <ul className="space-y-3">
            {data.items.map((r) => (
              <ReportRow key={r.id} report={r} canModerate={canModerate} onDone={setNotice} />
            ))}
          </ul>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} totalPages={data.totalPages} onPageChange={setPage} unitLabel="reports" />
        </>
      )}
    </>
  );
}

function ReportRow({ report, canModerate, onDone }: { report: AdminRoommateReport; canModerate: boolean; onDone: (m: string) => void }) {
  const resolve = useResolveRoommateReport();
  const [mode, setMode] = useState<"remove" | "dismiss" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const noteOk = note.trim().length >= RESOLUTION_MIN && note.trim().length <= RESOLUTION_MAX;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mode || !noteOk) return;
    setError(null);
    try {
      const result = await resolve.mutateAsync({
        id: report.id,
        input: { decision: mode === "remove" ? "RESOLVED" : "DISMISSED", resolution: note.trim(), takeDown: mode === "remove" },
      });
      onDone(result.removed ? "Report closed, and the card was removed." : "Report closed.");
      setMode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  return (
    <li className="rounded-lg border border-kampmax-border bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-kampmax-text">{ROOMMATE_REPORT_REASON_LABELS[report.reason]}</p>
        <p className="text-xs text-kampmax-text-secondary">
          {timeAgo(report.createdAt)} · reported by {report.reporterName ?? "someone"}
          {report.openReportsOnCard > 1 && ` · ${report.openReportsOnCard} open reports on this card`}
        </p>
      </div>
      {report.description && <p className="mt-1 text-sm text-kampmax-text-secondary">“{report.description}”</p>}
      <div className="mt-2 rounded-md bg-kampmax-muted/60 p-3 text-sm">
        <p className="font-medium text-kampmax-text">
          {report.card.name ?? "Unknown"}
          {report.card.campus ? ` · ${report.card.campus}` : ""}
          {report.card.removed ? " · removed" : ` · ${report.card.status.toLowerCase()}`}
        </p>
        <p className="mt-0.5 whitespace-pre-wrap text-kampmax-text-secondary">{report.card.about ?? "No text on the card."}</p>
      </div>
      {report.status !== "OPEN" && report.resolution && <p className="mt-2 text-xs text-kampmax-text-secondary">Decision: {report.resolution}</p>}
      {report.status === "OPEN" && canModerate && (
        <div className="mt-3">
          {mode ? (
            <form onSubmit={submit} className="space-y-2">
              <label className="block text-xs font-medium text-kampmax-text" htmlFor={`note-${report.id}`}>
                {mode === "remove" ? "Why the card is removed (the owner is told it was removed, not this note)" : "Why there is nothing to act on"}
              </label>
              <textarea
                id={`note-${report.id}`}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={RESOLUTION_MAX}
                className="w-full rounded-md border border-kampmax-border px-2.5 py-2 text-sm"
              />
              {error && (
                <p role="alert" className="text-xs text-red-700">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <button type="submit" disabled={!noteOk || resolve.isPending} className={cn(buttonClass, mode === "remove" && "border-red-300 text-red-700")}>
                  {resolve.isPending ? "Saving…" : mode === "remove" ? "Remove the card" : "Dismiss the report"}
                </button>
                <button type="button" className={buttonClass} onClick={() => setMode(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex gap-2">
              <button type="button" className={cn(buttonClass, "border-red-300 text-red-700")} onClick={() => setMode("remove")}>
                Remove card
              </button>
              <button type="button" className={buttonClass} onClick={() => setMode("dismiss")}>
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
