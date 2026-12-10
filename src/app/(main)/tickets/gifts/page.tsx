"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Gift } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useGiftAction, useMyGifts } from "@/hooks/use-events";
import { GIFT_STATUS_LABEL, eventDate, eventTime, naira, resendWaitMinutes } from "@/components/events/event-format";
import { cn } from "@/lib/utils";
import type { SentGift } from "@/types/event-ticketing";

const PILL: Record<SentGift["status"], string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CLAIMED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-neutral-200 text-neutral-700",
  EXPIRED: "bg-neutral-200 text-neutral-700",
};

/** Tickets I bought for people who had no account yet: waiting, claimed, or given back. */
export default function SentGiftsPage() {
  const { data, isPending, isError, refetch } = useMyGifts();
  const resend = useGiftAction("resend");
  const cancel = useGiftAction("cancel");
  const [taking, setTaking] = useState<SentGift | null>(null);
  const gifts = data ?? [];
  const error = resend.error ?? cancel.error;

  return (
    <PageContainer narrow className="space-y-4 pb-14">
      <div className="flex items-center gap-3">
        <Link href="/tickets" aria-label="Back to my tickets" className="text-neutral-500">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-bold text-neutral-900">Gifts I sent</h1>
      </div>

      {isPending ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-neutral-200/70" />)}
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-2xl border border-error-100 bg-error-50 p-6 text-center">
          <p className="text-sm font-semibold text-error-700">Couldn&apos;t load your gifts</p>
          <button onClick={() => refetch()} className="mt-3 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-error-700 shadow-sm">
            Try again
          </button>
        </div>
      ) : gifts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center">
          <Gift className="mx-auto h-10 w-10 text-neutral-300" />
          <p className="mt-3 text-sm font-semibold text-neutral-800">Nothing here yet</p>
          <p className="mt-1 text-xs text-neutral-500">
            When you buy a ticket for an email with no Kampmax account, it waits here until they sign up.
          </p>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="rounded-xl border border-error-100 bg-error-50 p-3 text-xs font-medium text-error-700">
              {error.message}
            </p>
          )}
          {gifts.map((g) => {
            const wait = resendWaitMinutes(g.canResendAt);
            return (
              <section key={g.id} className="space-y-1 rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-sm font-bold text-neutral-900">{g.event.title}</p>
                <p className="text-xs text-neutral-500">
                  {eventDate(g.event.startsAt)} &middot; {eventTime(g.event.startsAt)}
                </p>
                <p className="text-xs text-neutral-500">
                  To {g.email} &middot; {g.tierName} &middot; {g.total > 0 ? naira(g.total) : "Free"}
                </p>
                <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold", PILL[g.status])}>
                  {GIFT_STATUS_LABEL[g.status]}
                </span>
                {g.status === "PENDING" && (
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" disabled={wait > 0 || resend.isPending} onClick={() => resend.mutate(g.id)}>
                      {wait > 0 ? `Send again in ${wait} min` : "Send email again"}
                    </Button>
                    <Button variant="outline" onClick={() => setTaking(g)}>
                      Take it back
                    </Button>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}

      <ConfirmDialog
        open={taking !== null}
        destructive
        title="Take this gift back?"
        body={
          taking
            ? `The link we emailed to ${taking.email} stops working${taking.total > 0 ? ` and ${naira(taking.total)} goes back to your wallet` : ""}.`
            : ""
        }
        confirmLabel="Take it back"
        pending={cancel.isPending}
        onCancel={() => setTaking(null)}
        onConfirm={() => taking && cancel.mutate(taking.id, { onSettled: () => setTaking(null) })}
      />
    </PageContainer>
  );
}
