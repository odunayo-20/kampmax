"use client";

import { CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TimeStatus } from "@/lib/chat-refs";

const ZONE = "Africa/Lagos";

/** "Fri, 18 Dec at 3:00 pm": a time as people say it, in Nigerian time wherever the viewer is. */
export function timeText(at: string): string {
  const d = new Date(at);
  const day = new Intl.DateTimeFormat("en-NG", { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" }).format(d);
  const time = new Intl.DateTimeFormat("en-NG", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true }).format(d);
  return `${day} at ${time}`;
}

const PILL: Record<TimeStatus, { cls: string; label: (mine: boolean, peer: string) => string }> = {
  waiting: { cls: "bg-accent-100 text-accent-700", label: (mine, peer) => (mine ? `Waiting for ${peer || "an answer"}` : "Needs your answer") },
  accepted: { cls: "bg-success-50 text-success-700", label: () => "Accepted" },
  declined: { cls: "bg-neutral-100 text-neutral-600", label: () => "Can't make it" },
  passed: { cls: "bg-neutral-100 text-neutral-600", label: () => "Time has passed" },
};

/** A proposed time in the thread. The other person can accept or say they can't make it; the proposer sees where it stands. */
export function TimeCard({
  at,
  status,
  mine,
  peerName,
  onAnswer,
}: {
  at: string;
  status: TimeStatus;
  mine: boolean;
  peerName: string;
  onAnswer?: (answer: "accepted" | "declined") => void;
}) {
  const pill = PILL[status];
  const canAnswer = !mine && status === "waiting" && !!onAnswer;
  return (
    <div className="w-64 max-w-full space-y-1.5 text-kampmax-text sm:w-72" aria-label={`Proposed time: ${timeText(at)}. ${pill.label(mine, peerName)}`}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-kampmax-text-secondary">
        <CalendarClock className="h-4 w-4 text-primary-700" aria-hidden /> Proposed time
      </p>
      <p className="text-sm font-semibold">{timeText(at)}</p>
      <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold", pill.cls)}>{pill.label(mine, peerName)}</span>
      {canAnswer && (
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={() => onAnswer("accepted")} className="flex-1 rounded-lg bg-kampmax-blue px-3 py-1.5 text-xs font-semibold text-white hover:bg-kampmax-blue/90">
            Accept
          </button>
          <button type="button" onClick={() => onAnswer("declined")} className="flex-1 rounded-lg border border-kampmax-border px-3 py-1.5 text-xs font-semibold hover:bg-kampmax-muted/60">
            Can&apos;t make it
          </button>
        </div>
      )}
    </div>
  );
}
