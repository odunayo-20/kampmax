"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquareText } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { LoadingSkeleton } from "@/components/admin/LoadingSkeleton";
import { Pagination } from "@/components/admin/Pagination";
import { useDebounce } from "@/hooks/use-debounce";
import {
  CASE_CHAT_PURPOSES,
  CASE_TYPE_LABELS,
  SCOPE_LABELS,
  purposeLabel,
} from "@/lib/admin/case-chats";
import { apiClient } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";

interface Opening {
  id: string;
  at: string;
  staffName: string;
  caseType: string;
  caseId: string;
  scope: string;
  purpose: string;
  note: string | null;
}

interface StaffTotal {
  staffId: string | null;
  staffName: string;
  openings: number;
  wholeThread: number;
  lastAt: string;
}

interface OpeningsPage {
  items: Opening[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  byStaff: StaffTotal[];
}

const PAGE_SIZE = 20;

async function fetchOpenings(page: number, purpose: string, name: string): Promise<OpeningsPage> {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (purpose) params.set("purpose", purpose);
  if (name) params.set("q", name);
  const { data, error } = await apiClient.get<OpeningsPage>(`/admin/case-chats/openings?${params}`);
  if (error || !data) throw error ?? new Error("Could not load the chat access log.");
  return data;
}

export default function AdminChatAccessPage() {
  const [page, setPage] = useState(1);
  const [purpose, setPurpose] = useState("");
  const [name, setName] = useState("");
  const search = useDebounce(name.trim(), 300);
  const query = useQuery({
    queryKey: ["admin", "chat-access", page, purpose, search],
    queryFn: () => fetchOpenings(page, purpose, search),
    retry: false,
  });

  return (
    <div>
      <AdminPageHeader
        title="Chat access log"
        description="Every time staff opened a chat saved with a report or dispute: who, which case, how much they read and why."
      />

      {query.isPending ? (
        <LoadingSkeleton />
      ) : query.isError ? (
        <ErrorState
          message={query.error instanceof Error ? query.error.message : "Could not load the chat access log."}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="space-y-4">
          <section aria-label="Last 30 days by staff" className="rounded-lg border border-kampmax-border bg-white">
            <h2 className="border-b border-kampmax-border px-4 py-3 text-sm font-semibold text-kampmax-text">
              Last 30 days, by staff member
            </h2>
            {query.data.byStaff.length === 0 ? (
              <p className="px-4 py-3 text-xs text-kampmax-text-secondary">No chats opened in the last 30 days.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="text-kampmax-text-secondary">
                  <tr>
                    <th className="px-4 py-2 font-medium">Staff</th>
                    <th className="px-4 py-2 font-medium">Chats opened</th>
                    <th className="px-4 py-2 font-medium">Whole or live thread</th>
                    <th className="px-4 py-2 font-medium">Last opened</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kampmax-border/70">
                  {query.data.byStaff.map((s) => (
                    <tr key={s.staffId ?? s.staffName}>
                      <td className="px-4 py-2 font-medium text-kampmax-text">{s.staffName}</td>
                      <td className="px-4 py-2 tabular-nums">{s.openings}</td>
                      <td className="px-4 py-2 tabular-nums">{s.wholeThread}</td>
                      <td className="px-4 py-2">{formatDateTime(s.lastAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-label="Openings" className="rounded-lg border border-kampmax-border bg-white">
            <div className="flex flex-wrap gap-2 border-b border-kampmax-border px-4 py-3">
              <input
                type="search"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setPage(1);
                }}
                aria-label="Staff name"
                placeholder="Search by staff name"
                className="h-8 w-56 rounded-lg border border-kampmax-border px-3 text-xs focus:border-kampmax-blue focus:outline-none focus:ring-1 focus:ring-kampmax-blue"
              />
              <select
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  setPage(1);
                }}
                aria-label="Reason"
                className="h-8 rounded-lg border border-kampmax-border bg-white px-2 text-xs"
              >
                <option value="">Any reason</option>
                {CASE_CHAT_PURPOSES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {query.data.items.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="No openings"
                message="When staff open a chat saved with a report or dispute, it is listed here."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-kampmax-text-secondary">
                      <tr>
                        <th className="px-4 py-2 font-medium">When</th>
                        <th className="px-4 py-2 font-medium">Staff</th>
                        <th className="px-4 py-2 font-medium">Case</th>
                        <th className="px-4 py-2 font-medium">Read</th>
                        <th className="px-4 py-2 font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-kampmax-border/70">
                      {query.data.items.map((o) => (
                        <tr key={o.id} className="align-top">
                          <td className="whitespace-nowrap px-4 py-2">{formatDateTime(o.at)}</td>
                          <td className="px-4 py-2 font-medium text-kampmax-text">{o.staffName}</td>
                          <td className="px-4 py-2">
                            {CASE_TYPE_LABELS[o.caseType] ?? o.caseType}
                            <span className="block font-mono text-[10px] text-kampmax-text-secondary">{o.caseId}</span>
                          </td>
                          <td className="px-4 py-2">{SCOPE_LABELS[o.scope] ?? o.scope}</td>
                          <td className="px-4 py-2">
                            {purposeLabel(o.purpose)}
                            {o.note && <span className="block text-kampmax-text-secondary">{o.note}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={query.data.meta.page}
                  pageSize={query.data.meta.limit}
                  total={query.data.meta.total}
                  totalPages={query.data.meta.totalPages}
                  onPageChange={setPage}
                  unitLabel="openings"
                  className="border-t border-kampmax-border px-4 py-3"
                />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
