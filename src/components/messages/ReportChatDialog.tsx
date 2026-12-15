"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flag, X } from "lucide-react";
import { Button } from "@/components/ui";
import { CHAT_REPORT_DETAILS_MAX_CHARS, CHAT_REPORT_NOTE, CHAT_REPORT_REASONS, type ChatReportReason } from "@/lib/chat-safety";
import { getRefusalMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { reportConversation } from "@/services/messages-api";

/** Tell the Kampmax team about a whole chat, or one message in it (when messageId is set). */
export function ReportChatDialog({
  open,
  conversationId,
  messageId,
  onClose,
}: {
  open: boolean;
  conversationId: string;
  messageId?: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ChatReportReason | "">("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setDetails("");
    setError(null);
    setSent(false);
    setPending(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending, onClose]);

  if (!open) return null;
  const title = messageId ? "Report this message" : "Report this chat";

  const submit = async () => {
    if (!reason) return;
    setError(null);
    setPending(true);
    try {
      await reportConversation(conversationId, { reason, details: details.trim() || undefined, messageId });
      setSent(true);
    } catch (e) {
      setError(getRefusalMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40" aria-hidden onClick={pending ? undefined : onClose} />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-bold text-kampmax-text">{title}</h2>
          <button type="button" onClick={onClose} disabled={pending} aria-label="Close" className="rounded-md p-1.5 text-kampmax-text-secondary hover:bg-kampmax-muted">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {sent ? (
          <div className="mt-6 flex flex-col items-center text-center" role="status">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-3 text-sm font-semibold text-kampmax-text">Thanks, we&apos;ll take a look</p>
            <p className="mt-1 max-w-xs text-xs text-kampmax-text-secondary">The Kampmax team reviews every report.</p>
            <Button size="sm" className="mt-5" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <>
            <fieldset className="mt-5">
              <legend className="mb-2 text-xs font-semibold text-kampmax-text">What&apos;s wrong? *</legend>
              <ul className="space-y-2">
                {CHAT_REPORT_REASONS.map((r) => (
                  <li key={r.value}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm",
                        reason === r.value ? "border-kampmax-blue bg-kampmax-blue/5" : "border-kampmax-border hover:bg-kampmax-muted/50"
                      )}
                    >
                      <input type="radio" name="chat-report-reason" checked={reason === r.value} onChange={() => setReason(r.value)} className="h-4 w-4 accent-kampmax-blue" />
                      <span className="font-medium text-kampmax-text">{r.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-kampmax-text" htmlFor="chat-report-details">
                What happened? <span className="font-normal text-kampmax-text-secondary">(optional)</span>
              </label>
              <textarea
                id="chat-report-details"
                rows={3}
                value={details}
                maxLength={CHAT_REPORT_DETAILS_MAX_CHARS}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full rounded-md border border-kampmax-border bg-white px-3 py-2 text-sm shadow-sm focus:border-kampmax-blue focus:outline-none focus:ring-2 focus:ring-kampmax-blue/20"
              />
            </div>

            <p className="mt-3 rounded-lg bg-kampmax-muted px-3 py-2 text-xs text-kampmax-text-secondary">{CHAT_REPORT_NOTE}</p>

            {error && (
              <p role="alert" className="mt-3 text-sm text-kampmax-error">
                {error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={onClose} disabled={pending}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => void submit()} disabled={!reason || pending}>
                <Flag className="mr-1.5 h-4 w-4" aria-hidden />
                {pending ? "Sending…" : "Send report"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
