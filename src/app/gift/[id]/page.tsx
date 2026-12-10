"use client";

import { use, useEffect } from "react";
import Link from "next/link";
import { Calendar, MapPin } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useClaimGifts, useGiftPreview } from "@/hooks/use-events";
import { eventDate, eventTime } from "@/components/events/event-format";

interface PageProps {
  params: Promise<{ id: string }>;
}

const button = "flex h-11 w-full items-center justify-center rounded-xl text-sm font-bold";

/**
 * Where the link in a "got you a ticket" email lands. Anyone can see what it is for; the ticket itself is
 * claimed by signing up (or in) with the address it was sent to, which the server checks.
 */
export default function GiftPage({ params }: PageProps) {
  const { id } = use(params);
  const { user } = useAuth();
  const { data: gift, isPending, isError } = useGiftPreview(id);
  const claim = useClaimGifts();
  const waiting = gift?.status === "PENDING";
  const { mutate, isIdle } = claim;

  // A gift for an account that already exists is claimed the moment it is opened signed in.
  useEffect(() => {
    if (user && waiting && isIdle) mutate();
  }, [user, waiting, isIdle, mutate]);

  if (isPending) {
    return <div className="mx-auto max-w-md p-4" aria-busy="true"><div className="h-48 animate-pulse rounded-3xl bg-neutral-200/70" /></div>;
  }
  if (isError || !gift) {
    return (
      <div className="mx-auto max-w-md p-8 text-center text-sm text-neutral-600">
        We couldn&apos;t find this gift. <Link href="/events" className="font-semibold text-primary-700">Browse events</Link>
      </div>
    );
  }
  const got = (claim.data?.claimed ?? 0) > 0;

  return (
    <main className="mx-auto max-w-md space-y-4 p-4 pt-10">
      <section className="space-y-1 rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-xs text-neutral-500">{gift.from} got you a ticket to</p>
        <h1 className="text-lg font-bold text-neutral-900">{gift.event.title}</h1>
        <p className="flex items-center gap-1 text-xs text-neutral-500">
          <Calendar className="h-3 w-3" /> {eventDate(gift.event.startsAt)} &middot; {eventTime(gift.event.startsAt)}
        </p>
        <p className="flex items-center gap-1 text-xs text-neutral-500">
          <MapPin className="h-3 w-3" /> {gift.event.location}
        </p>
      </section>

      {got ? (
        <>
          <p className="text-sm text-neutral-600">The ticket is yours. It is in your tickets, ready to show at the door.</p>
          <Link href="/tickets" className={`${button} bg-primary-600 text-white hover:bg-primary-700`}>Open my tickets</Link>
        </>
      ) : !waiting ? (
        <p className="text-sm text-neutral-600">
          {gift.status === "CLAIMED"
            ? "This ticket has already been claimed."
            : "This gift is no longer available. The person who bought it was refunded."}
        </p>
      ) : user ? (
        <>
          <p className="text-sm text-neutral-600">
            {claim.isPending
              ? "Checking your account…"
              : `This gift was sent to ${gift.emailHint}, which is not the address on your account. Sign in or sign up with that address to claim it.`}
          </p>
          <Link href="/tickets" className={`${button} border border-neutral-300 text-neutral-700`}>My tickets</Link>
        </>
      ) : (
        <>
          <p className="text-sm text-neutral-600">
            Create a free Kampmax account with {gift.emailHint}. Once you verify that email, the ticket is added to your account.
          </p>
          <Link href="/register" className={`${button} bg-primary-600 text-white hover:bg-primary-700`}>Create account</Link>
          <Link href="/login" className={`${button} border border-neutral-300 text-neutral-700`}>I already have an account</Link>
        </>
      )}
    </main>
  );
}
