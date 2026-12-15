"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { useRoommateActions, useRoommateRequests } from "@/hooks/use-roommates";
import { useAuth } from "@/lib/auth-context";
import { describeHousingError } from "@/lib/accommodation-text";
import { requestStatus, type RoommateRequest } from "@/lib/roommates";
import { timeAgo } from "@/lib/utils";
import { LoadError, Pill } from "./enquiry-parts";

/** Hellos I got (accept to open a chat, or decline) and hellos I sent. The app has the same screen. */
export function RoommateRequests() {
  const { status } = useAuth();
  const q = useRoommateRequests();
  const actions = useRoommateActions();
  const failure = actions.answer.error ?? actions.withdraw.error;
  const busy = actions.answer.isPending || actions.withdraw.isPending;

  const row = (r: RoommateRequest) => {
    const state = requestStatus(r);
    return (
      <li key={r.id} className="rounded-xl border border-kampmax-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold text-kampmax-text">{r.name}</p>
          <Pill label={state.label} tone={state.tone} />
        </div>
        <p className="mt-2 text-sm text-kampmax-text">{r.message}</p>
        <p className="mt-1 text-xs text-kampmax-text-secondary">{timeAgo(r.createdAt)}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {r.direction === "IN" && r.status === "PENDING" && (
            <>
              <button type="button" disabled={busy} onClick={() => actions.answer.mutate({ id: r.id, action: "ACCEPT" })} className="rounded-lg bg-kampmax-blue px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">Accept</button>
              <button type="button" disabled={busy} onClick={() => actions.answer.mutate({ id: r.id, action: "DECLINE" })} className="rounded-lg border border-kampmax-border px-3 py-2 text-sm disabled:opacity-60">Decline</button>
            </>
          )}
          {r.direction === "OUT" && r.status === "PENDING" && (
            <button type="button" disabled={busy} onClick={() => actions.withdraw.mutate(r.id)} className="rounded-lg border border-kampmax-border px-3 py-2 text-sm disabled:opacity-60">Withdraw</button>
          )}
          {r.status === "ACCEPTED" && r.conversationId && (
            <Link href={`/chat/${r.conversationId}`} className="rounded-lg bg-kampmax-blue px-3 py-2 text-sm font-semibold text-white">Open chat</Link>
          )}
        </div>
      </li>
    );
  };

  const incoming = q.data?.incoming ?? [];
  const outgoing = q.data?.outgoing ?? [];
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/accommodation/roommates" className="text-sm text-kampmax-blue hover:underline">← Find a roommate</Link>
      <h1 className="mt-3 text-3xl font-bold text-kampmax-text">Roommate requests</h1>

      {status !== "authenticated" ? (
        <p className="mt-6 text-sm text-kampmax-text-secondary">
          <Link href={`/login?returnTo=${encodeURIComponent("/accommodation/roommates/requests")}`} className="font-semibold text-kampmax-blue underline">Sign in</Link> to see your requests.
        </p>
      ) : q.isPending ? (
        <div className="mt-6 h-32 animate-pulse rounded-xl bg-kampmax-muted" />
      ) : q.isError ? (
        <div className="mt-6"><LoadError what="load your requests" error={q.error} onRetry={() => void q.refetch()} /></div>
      ) : incoming.length === 0 && outgoing.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-kampmax-border bg-white p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-neutral-400" aria-hidden />
          <p className="mt-3 font-semibold text-kampmax-text">No requests yet</p>
          <p className="mt-1 text-sm text-kampmax-text-secondary">When someone says hello, or you do, it shows here.</p>
          <Link href="/accommodation/roommates" className="mt-4 inline-block rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white">Find a roommate</Link>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {incoming.length > 0 && (
            <section>
              <h2 className="font-bold text-kampmax-text">Said hello to you</h2>
              <ul className="mt-2 space-y-3">{incoming.map(row)}</ul>
            </section>
          )}
          {outgoing.length > 0 && (
            <section>
              <h2 className="font-bold text-kampmax-text">You said hello to</h2>
              <ul className="mt-2 space-y-3">{outgoing.map(row)}</ul>
            </section>
          )}
          {failure && <p role="alert" className="text-sm text-red-700">{describeHousingError(failure)}</p>}
        </div>
      )}
    </main>
  );
}
