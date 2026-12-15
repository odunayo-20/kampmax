"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, UserX } from "lucide-react";
import { SettingsPageShell } from "@/components/settings/SettingsPageShell";
import { Avatar } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { getRefusalMessage } from "@/lib/error-messages";
import { fetchBlockedPeople, unblockPerson } from "@/services/account-safety";

/** People you blocked in chat, each with a way to unblock. */
export default function BlockedPeoplePage() {
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const blocked = useQuery({ queryKey: ["blocks"], queryFn: fetchBlockedPeople, enabled: status === "authenticated" });
  const unblock = useMutation({
    mutationFn: unblockPerson,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["blocks"] }),
  });
  const people = blocked.data ?? [];

  return (
    <SettingsPageShell title="Blocked people" trail={[{ label: "Settings", href: "/profile/settings" }, { label: "Privacy and data", href: "/profile/settings/privacy" }]}>
      {blocked.isPending ? (
        <div className="flex justify-center py-12" role="status" aria-label="Loading blocked people">
          <Loader2 className="h-6 w-6 animate-spin text-kampmax-blue" />
        </div>
      ) : blocked.isError ? (
        <p role="alert" className="text-sm text-kampmax-error">
          Could not load blocked people.{" "}
          <button className="underline" onClick={() => void blocked.refetch()}>
            Try again
          </button>
        </p>
      ) : people.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <UserX className="h-8 w-8 text-kampmax-text-secondary" aria-hidden />
          <p className="text-sm font-semibold text-kampmax-text">No blocked people</p>
          <p className="max-w-xs text-sm text-kampmax-text-secondary">People you block in a chat show here. You can unblock them any time.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-kampmax-border bg-white p-3">
              <Avatar name={p.name} src={p.avatar ?? undefined} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-kampmax-text">{p.name}</p>
                {p.username && <p className="truncate text-xs text-kampmax-text-secondary">@{p.username}</p>}
              </div>
              <button
                onClick={() => unblock.mutate(p.id)}
                disabled={unblock.isPending && unblock.variables === p.id}
                className="rounded-lg border border-kampmax-border px-3 py-1.5 text-xs font-semibold text-kampmax-text hover:bg-kampmax-muted disabled:opacity-50"
              >
                {unblock.isPending && unblock.variables === p.id ? "Unblocking…" : "Unblock"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {unblock.isError && (
        <p role="alert" className="text-sm text-kampmax-error">
          {getRefusalMessage(unblock.error)}
        </p>
      )}
    </SettingsPageShell>
  );
}
