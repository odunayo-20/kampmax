"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { pickOccasion } from "@/lib/occasions";
import { markNotificationReadLive } from "@/services/notification-feed";
import { fetchOccasionCandidates } from "@/services/occasion-card";

/**
 * Shows the latest birthday, new-month or Monday message on Home, so it is seen even if the push was missed.
 * Dismissing marks the notification read. Shows nothing when there is none, or while signed out.
 */
export function OccasionCard() {
  const { status, user } = useAuth();
  const queryClient = useQueryClient();
  const signedIn = status === "authenticated" && !!user;
  const feed = useQuery({
    queryKey: ["notifications", "occasion", user?.id],
    queryFn: fetchOccasionCandidates,
    enabled: signedIn,
    staleTime: 60_000,
  });
  const read = useMutation({
    mutationFn: markNotificationReadLive,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const message = signedIn && feed.data ? pickOccasion(feed.data) : null;
  if (!message) return null;

  return (
    <section
      aria-label={message.title}
      className="flex items-start justify-between gap-4 rounded-2xl border border-primary-100 bg-primary-50/60 p-4"
    >
      <div>
        <h2 className="text-sm font-bold text-neutral-900">{message.title}</h2>
        <p className="mt-0.5 text-xs text-neutral-600">{message.body}</p>
      </div>
      <button
        type="button"
        disabled={read.isPending}
        onClick={() => read.mutate(message.id)}
        className="shrink-0 text-xs font-semibold text-neutral-500 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60"
      >
        Dismiss
      </button>
    </section>
  );
}
