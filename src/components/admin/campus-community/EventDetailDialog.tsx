"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { formatDateShort, formatNaira, formatTime } from "@/lib/utils";
import { communityService } from "@/services/admin";
import { eventStatusLabel, eventStatusVariant } from "./campus-community-meta";
import { communityCampusName } from "./campus-community-utils";
import type { CommunityEvent, CommunityEventDetail } from "@/types/admin";

const REASON_LABEL: Record<string, string> = {
  scam: "Looks like a scam",
  misleading: "Misleading details",
  inappropriate: "Inappropriate",
  duplicate: "Duplicate",
  other: "Other",
};

export function EventDetailDialog({
  eventId,
  onClose,
  onChanged,
  onTakeDown,
  onToast,
}: {
  eventId: string | null;
  onClose: () => void;
  onChanged: () => void;
  onTakeDown: (event: CommunityEvent) => void;
  onToast: (tone: "success" | "error", text: string) => void;
}) {
  const [event, setEvent] = useState<CommunityEventDetail | null>(null);
  const [error, setError] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    setEvent(null);
    setError(false);
    communityService
      .getEventDetail(eventId)
      .then((e) => {
        if (cancelled) return;
        if (e) setEvent(e);
        else setError(true);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [eventId, onClose]);

  if (!eventId) return null;

  const open = event?.reports.filter((r) => r.status === "open") ?? [];
  const canTakeDown =
    event !== null &&
    (event.status === "upcoming" || event.status === "live") &&
    !event.revenuePaidOut;

  async function dismiss() {
    if (!event) return;
    setWorking(true);
    try {
      await communityService.dismissEventReports(event.id);
      onToast("success", "Reports dismissed. The event stays up.");
      onChanged();
      onClose();
    } catch (err) {
      onToast("error", err instanceof Error ? err.message : "Couldn't dismiss the reports.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Event details"
    >
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-kampmax-border bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-kampmax-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-kampmax-text">
              {event?.title ?? "Event details"}
            </h2>
            {event && (
              <p className="mt-0.5 truncate text-xs text-kampmax-text-secondary">
                {event.organizer.name} · {communityCampusName(event.campusId)} · {event.venue}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-kampmax-text-secondary hover:bg-kampmax-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {!event && !error && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-kampmax-text-secondary" />
            </div>
          )}
          {error && (
            <p className="py-6 text-center text-kampmax-text-secondary">
              Couldn&apos;t load this event.
            </p>
          )}
          {event && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  variant={eventStatusVariant(event.status)}
                  label={eventStatusLabel(event.status)}
                />
                <span className="text-xs tabular-nums text-kampmax-text-secondary">
                  {formatDateShort(event.startsAt)} · {formatTime(event.startsAt)}
                </span>
              </div>

              {event.coverImageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.coverImageUrl}
                  alt=""
                  className="max-h-48 w-full rounded-lg object-cover"
                />
              )}
              {event.description && (
                <p className="whitespace-pre-wrap leading-relaxed text-kampmax-text">
                  {event.description}
                </p>
              )}

              <section>
                <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-kampmax-text-secondary">
                  Tickets · {event.ticketsSold} sold · {formatNaira(event.ticketRevenue)}
                </h3>
                {event.tiers.length === 0 ? (
                  <p className="text-xs text-kampmax-text-secondary">No ticket tiers.</p>
                ) : (
                  <ul className="divide-y divide-kampmax-border rounded-lg border border-kampmax-border">
                    {event.tiers.map((t) => (
                      <li key={t.name} className="flex justify-between gap-3 px-3 py-2 text-xs">
                        <span className="font-medium text-kampmax-text">{t.name}</span>
                        <span className="tabular-nums text-kampmax-text-secondary">
                          {t.price === 0 ? "Free" : formatNaira(t.price)} · {t.sold}
                          {t.quantity === null ? "" : `/${t.quantity}`} sold
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-kampmax-text-secondary">
                  Reports ({event.reports.length})
                </h3>
                {event.reports.length === 0 ? (
                  <p className="text-xs text-kampmax-text-secondary">Nobody has reported this event.</p>
                ) : (
                  <ul className="space-y-2">
                    {event.reports.map((r) => (
                      <li key={r.id} className="rounded-lg border border-kampmax-border px-3 py-2 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-medium text-kampmax-text">
                            {REASON_LABEL[r.reason] ?? r.reason}
                          </span>
                          <span className="capitalize text-kampmax-text-secondary">{r.status}</span>
                        </div>
                        {r.details && (
                          <p className="mt-1 text-kampmax-text-secondary">{r.details}</p>
                        )}
                        <p className="mt-1 text-[11px] text-kampmax-text-secondary">
                          {r.reporterName} · {formatDateShort(r.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {event.cancelReason && (
                <p className="rounded-lg bg-kampmax-muted px-3 py-2 text-xs text-kampmax-text">
                  Taken down: {event.cancelReason}
                </p>
              )}
              {event.revenuePaidOut && event.status !== "cancelled" && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  The ticket money was already paid out to the organiser, so this event can no
                  longer be taken down here.
                </p>
              )}
            </>
          )}
        </div>

        {event && (open.length > 0 || canTakeDown) && (
          <div className="flex justify-end gap-2 border-t border-kampmax-border px-5 py-3">
            {open.length > 0 && (
              <button
                type="button"
                onClick={() => void dismiss()}
                disabled={working}
                className="inline-flex h-9 items-center rounded-md border border-kampmax-border bg-white px-3.5 text-sm font-medium text-kampmax-text hover:bg-kampmax-muted/60 disabled:opacity-60"
              >
                Dismiss reports
              </button>
            )}
            {canTakeDown && (
              <button
                type="button"
                onClick={() => onTakeDown(event)}
                disabled={working}
                className="inline-flex h-9 items-center rounded-md bg-kampmax-error px-3.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                Take down
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
