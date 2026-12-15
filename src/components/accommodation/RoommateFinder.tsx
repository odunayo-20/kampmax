"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Users } from "lucide-react";
import { useMyRoommateCard, useRoommateActions, useRoommates } from "@/hooks/use-roommates";
import { useAuth } from "@/lib/auth-context";
import { describeHousingError } from "@/lib/accommodation-text";
import {
  habitLine,
  matchText,
  matchTone,
  myRequestText,
  requestProblem,
  ROOMMATE_EMPTY,
  ROOMMATE_INTRO,
  ROOMMATE_REPORT_MAX,
  ROOMMATE_REPORT_REASONS,
  ROOMMATE_REPORT_THANKS,
  ROOMMATE_REQUEST_MAX,
  ROOMMATE_SAFETY_NOTE,
  shareRentText,
  type RoommateCard,
} from "@/lib/roommates";
import { formatNaira } from "@/lib/utils";
import { LoadError, Pill } from "./enquiry-parts";

/** People on the student's campus who are looking for a roommate, best fit first. The app has the same screen. */
export function RoommateFinder() {
  const { status } = useAuth();
  const listing = useSearchParams().get("listing") ?? undefined;
  const mine = useMyRoommateCard();
  const card = mine.data ?? null;
  const live = !!card && card.status !== "CLOSED";
  const list = useRoommates(listing, live);
  const [asking, setAsking] = useState<RoommateCard | null>(null);
  const [reporting, setReporting] = useState<RoommateCard | null>(null);
  const cardLink = listing ? `/accommodation/roommates/card?listing=${listing}` : "/accommodation/roommates/card";
  const button = "rounded-lg border border-kampmax-border bg-white px-3 py-2 text-sm hover:bg-kampmax-muted/40";

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/accommodation" className="text-sm text-kampmax-blue hover:underline">← Find a place to live</Link>
      <h1 className="mt-3 text-3xl font-bold text-kampmax-text">Find a roommate</h1>

      {status !== "authenticated" ? (
        <p className="mt-6 text-sm text-kampmax-text-secondary">
          <Link href={`/login?returnTo=${encodeURIComponent("/accommodation/roommates")}`} className="font-semibold text-kampmax-blue underline">Sign in</Link> to find a roommate.
        </p>
      ) : mine.isPending ? (
        <div className="mt-6 h-40 animate-pulse rounded-xl bg-kampmax-muted" />
      ) : mine.isError ? (
        <div className="mt-6"><LoadError what="load your roommate card" error={mine.error} onRetry={() => void mine.refetch()} /></div>
      ) : !live ? (
        <div className="mt-6 rounded-xl border border-dashed border-kampmax-border bg-white p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-neutral-400" aria-hidden />
          <p className="mt-3 font-semibold text-kampmax-text">{card ? "Your card is closed" : "Make your roommate card"}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-kampmax-text-secondary">{ROOMMATE_INTRO}</p>
          <Link href={cardLink} className="mt-4 inline-block rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white">
            {card ? "Open my card again" : "Make my card"}
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={cardLink} className={button}>My card</Link>
            <Link href="/accommodation/roommates/requests" className={button}>
              {card.pendingRequests > 0 ? `Requests (${card.pendingRequests})` : "Requests"}
            </Link>
          </div>
          {card.status === "PAUSED" && (
            <p className="mt-3 rounded-md bg-kampmax-muted/60 p-3 text-sm text-kampmax-text">Your card is paused, so nobody can see it. Open My card to show it again.</p>
          )}
          <p className="mt-3 text-sm text-kampmax-text-secondary">{ROOMMATE_SAFETY_NOTE}</p>
          {list.isPending ? (
            <div className="mt-5 space-y-3">{[0, 1].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-kampmax-muted" />)}</div>
          ) : list.isError ? (
            <div className="mt-5"><LoadError what="load people" error={list.error} onRetry={() => void list.refetch()} /></div>
          ) : list.data.items.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-kampmax-border bg-white p-8 text-center">
              <p className="font-semibold text-kampmax-text">{ROOMMATE_EMPTY.title}</p>
              <p className="mt-1 text-sm text-kampmax-text-secondary">{ROOMMATE_EMPTY.text}</p>
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {list.data.items.map((c) => (
                <li key={c.id} className="rounded-xl border border-kampmax-border bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-kampmax-text">{c.name}</p>
                    <Pill label={matchText(c)} tone={matchTone(c.score)} />
                  </div>
                  <p className="mt-2 text-sm text-kampmax-text-secondary">{habitLine(c)}</p>
                  {shareRentText(c.maxRent, formatNaira) && <p className="mt-1 text-sm text-kampmax-text-secondary">{shareRentText(c.maxRent, formatNaira)}</p>}
                  {c.listingTitle && c.listingId && (
                    <p className="mt-1 text-sm text-kampmax-text-secondary">
                      Wants to share: <Link href={`/accommodation/${c.listingId}`} className="font-semibold text-kampmax-blue hover:underline">{c.listingTitle}</Link>
                    </p>
                  )}
                  {c.about && <p className="mt-2 text-sm text-kampmax-text">{c.about}</p>}
                  <div className="mt-3">
                    {myRequestText(c.myRequest) ? (
                      <p className="text-sm text-kampmax-text-secondary">{myRequestText(c.myRequest)}</p>
                    ) : (
                      <button type="button" onClick={() => setAsking(c)} className="rounded-lg bg-kampmax-blue px-3 py-2 text-sm font-semibold text-white">
                        Say hello
                      </button>
                    )}
                    <button type="button" onClick={() => setReporting(c)} className="ml-3 text-sm text-kampmax-text-secondary underline">
                      Report this card
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {asking && <HelloDialog key={asking.id} card={asking} onClose={() => setAsking(null)} />}
      {reporting && <ReportDialog key={reporting.id} card={reporting} onClose={() => setReporting(null)} />}
    </main>
  );
}

/** Telling the team a card is wrong. One report per person per card; the server says so if it was sent before. */
function ReportDialog({ card, onClose }: { card: RoommateCard; onClose: () => void }) {
  const actions = useRoommateActions();
  const [reason, setReason] = useState<string>(ROOMMATE_REPORT_REASONS[0].id);
  const [detail, setDetail] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(null);
    try {
      await actions.report.mutateAsync({ postId: card.id, reason, description: detail });
      setSent(true);
    } catch (error) {
      setProblem(describeHousingError(error));
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Report this card" className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <form onSubmit={(e) => void send(e)} className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-lg font-bold text-kampmax-text">Report this card</h2>
        {sent ? (
          <>
            <p role="status" className="text-sm text-kampmax-text-secondary">{ROOMMATE_REPORT_THANKS}</p>
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className="rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white">Done</button>
            </div>
          </>
        ) : (
          <>
            <fieldset className="space-y-1.5">
              <legend className="text-sm text-kampmax-text-secondary">What is wrong</legend>
              {ROOMMATE_REPORT_REASONS.map((r) => (
                <label key={r.id} className="flex items-center gap-2 text-sm text-kampmax-text">
                  <input type="radio" name="reason" checked={reason === r.id} onChange={() => setReason(r.id)} />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm text-kampmax-text-secondary">
              Tell us more (optional)
              <textarea value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={ROOMMATE_REPORT_MAX} rows={3} className="mt-1 block w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm text-kampmax-text" />
            </label>
            {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-lg border border-kampmax-border px-4 py-2 text-sm">Cancel</button>
              <button type="submit" disabled={actions.report.isPending} className="rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {actions.report.isPending ? "Sending..." : "Send report"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

/** A short hello to one person. No contact details: the server refuses them too. */
function HelloDialog({ card, onClose }: { card: RoommateCard; onClose: () => void }) {
  const actions = useRoommateActions();
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = requestProblem(message);
    setProblem(found);
    if (found) return;
    try {
      await actions.send.mutateAsync({ postId: card.id, message });
      onClose();
    } catch (reason) {
      setProblem(describeHousingError(reason));
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Say hello to ${card.name}`} className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <form onSubmit={(e) => void send(e)} className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-lg font-bold text-kampmax-text">Say hello to {card.name}</h2>
        <p className="text-sm text-kampmax-text-secondary">Say who you are and what you are looking for. No phone numbers, emails or links. If they say yes, you can chat here.</p>
        <label className="block text-sm text-kampmax-text-secondary">
          Your message
          <textarea
            value={message}
            onChange={(e) => { setMessage(e.target.value); setProblem(null); }}
            maxLength={ROOMMATE_REQUEST_MAX}
            rows={4}
            placeholder="Hi, I am in 300 level and need a roommate for next session."
            className="mt-1 block w-full rounded-lg border border-kampmax-border px-3 py-2 text-sm text-kampmax-text"
          />
        </label>
        {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-kampmax-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={actions.send.isPending} className="rounded-lg bg-kampmax-blue px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {actions.send.isPending ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}
