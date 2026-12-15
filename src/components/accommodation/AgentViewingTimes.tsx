"use client";

import { FormEvent, useState } from "react";
import {
  useMyAccommodationViewingTimes,
  useOfferAccommodationViewingTime,
  useWithdrawAccommodationViewingTime,
} from "@/hooks/use-accommodation";
import {
  describeWhen,
  SLOT_CAPACITIES,
  slotBookedText,
  VIEWING_OFFER_HINT,
  visitTimeProblem,
  visitWindow,
} from "@/lib/accommodation-enquiry";
import { describeHousingError } from "@/lib/accommodation-text";
import { ChipGroup } from "./FilterChips";
import { Section, useAsk, useRun } from "./enquiry-parts";

/** An agent's viewing times for one listing: what is on offer and how many are booked, a way to add one, and to take one back. */
export function AgentViewingTimes({ listingId }: { listingId: string }) {
  const q = useMyAccommodationViewingTimes(listingId);
  const offer = useOfferAccommodationViewingTime();
  const withdraw = useWithdrawAccommodationViewingTime();
  const [adding, setAdding] = useState(false);
  const [when, setWhen] = useState("");
  const [capacity, setCapacity] = useState("1");
  const [problem, setProblem] = useState<string | null>(null);
  const { error, run } = useRun();
  const { confirm, dialog } = useAsk(withdraw.isPending);
  const range = visitWindow();
  const slots = q.data ?? [];

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = new Date(when);
    const found = visitTimeProblem(date);
    setProblem(found);
    if (found) return;
    try {
      await offer.mutateAsync({ listingId, time: date.toISOString(), capacity: Number(capacity) });
      setAdding(false);
      setWhen("");
    } catch (reason) {
      setProblem(describeHousingError(reason));
    }
  }

  return (
    <Section title="Viewing times" hint={VIEWING_OFFER_HINT}>
      {slots.length === 0 && !q.isPending && (
        <p className="text-sm text-kampmax-text-secondary">No times offered. Students can still ask for a time of their own.</p>
      )}
      <ul className="space-y-2">
        {slots.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold text-kampmax-text">{describeWhen(s.startsAt)}</span>
              <span className="text-xs text-kampmax-text-secondary">{slotBookedText(s.booked, s.capacity)}</span>
            </span>
            <button
              type="button"
              disabled={withdraw.isPending}
              onClick={() =>
                confirm({
                  title: "Take this time back?",
                  body:
                    s.booked > 0
                      ? `${s.booked} ${s.booked === 1 ? "person has" : "people have"} booked ${describeWhen(s.startsAt)}. They will be told and their visit called off.`
                      : `${describeWhen(s.startsAt)} will no longer be offered.`,
                  confirmLabel: "Take it back",
                  run: () => run(() => withdraw.mutateAsync(s.id)),
                })
              }
              className="rounded-md border border-kampmax-border px-3 py-2 text-xs text-red-700 disabled:opacity-50"
            >
              Take back
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form className="space-y-3" onSubmit={(e) => void add(e)}>
          <label className="block text-xs text-kampmax-text-secondary">
            Date and time
            <input
              type="datetime-local"
              min={range.min}
              max={range.max}
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
                setProblem(null);
              }}
              className="mt-1 block rounded-md border border-kampmax-border bg-white px-2 py-2 text-sm text-kampmax-text"
            />
          </label>
          <div>
            <p className="text-xs text-kampmax-text-secondary">How many people can come</p>
            <div className="mt-1">
              <ChipGroup label="How many people can come" options={SLOT_CAPACITIES} value={capacity} onChange={setCapacity} />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={offer.isPending} className="rounded-md bg-kampmax-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              {offer.isPending ? "Saving..." : "Offer this time"}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setProblem(null);
              }}
              className="rounded-md border border-kampmax-border px-3 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="rounded-md border border-kampmax-border px-3 py-2 text-xs font-semibold">
          Offer a time
        </button>
      )}
      {(problem || error) && (
        <p role="alert" className="text-sm text-red-700">
          {problem ?? error}
        </p>
      )}
      {dialog}
    </Section>
  );
}
