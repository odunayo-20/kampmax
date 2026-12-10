"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { reportEventApi, type EventReportReason } from "@/services/event-tickets";

const REASONS: { value: EventReportReason; label: string }[] = [
  { value: "SCAM", label: "It looks like a scam" },
  { value: "MISLEADING", label: "The details are misleading" },
  { value: "INAPPROPRIATE", label: "It is inappropriate" },
  { value: "DUPLICATE", label: "It is a duplicate" },
  { value: "OTHER", label: "Something else" },
];

export function ReportEvent({ eventId, organizerId }: { eventId: string; organizerId: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<EventReportReason>("SCAM");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!user || user.id === organizerId) return null;

  if (done) {
    return <p className="px-1 pb-2 text-center text-xs text-neutral-500">Thanks, we will review this event.</p>;
  }

  async function submit() {
    setBusy(true);
    setMessage(null);
    try {
      await reportEventApi(eventId, reason, details.trim());
      setDone(true);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Couldn't send your report. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex items-center gap-1.5 py-2 text-xs font-semibold text-neutral-500 hover:text-neutral-800"
      >
        <Flag className="h-3.5 w-3.5" aria-hidden /> Report this event
      </button>
    );
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="text-sm font-bold text-neutral-900">Report this event</h2>
      <div className="mt-3 space-y-2">
        {REASONS.map((r) => (
          <label key={r.value} className="flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="radio"
              name="report-reason"
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
            />
            {r.label}
          </label>
        ))}
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={500}
        rows={3}
        placeholder="Anything else we should know (optional)"
        className="mt-3 w-full rounded-xl border border-neutral-200 p-3 text-sm"
      />
      {message && <p className="mt-2 text-xs text-error-700">{message}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={busy}
          className="rounded-lg border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-700"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Sending…" : "Send report"}
        </button>
      </div>
    </section>
  );
}
