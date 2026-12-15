"use client";

import { useAccommodationViewingSlots, useBookAccommodationViewing } from "@/hooks/use-accommodation";
import { describeWhen, spotsText, VIEWING_PICK_HINT } from "@/lib/accommodation-enquiry";
import { describeHousingError } from "@/lib/accommodation-text";
import { Section } from "./enquiry-parts";

/** The times the agent offers to view a place. Clicking one books it; the agent has already said yes. Shows nothing when none are offered. */
export function ViewingTimes({ listingId, enquiryId, disabled }: { listingId: string; enquiryId: string; disabled?: boolean }) {
  const slots = useAccommodationViewingSlots(listingId);
  const book = useBookAccommodationViewing();
  const items = slots.data ?? [];
  if (items.length === 0) return null;
  const off = disabled || book.isPending;

  return (
    <Section title="Times you can book" hint={VIEWING_PICK_HINT}>
      <ul className="space-y-2">
        {items.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={off}
              aria-label={`Book ${describeWhen(s.startsAt)}`}
              onClick={() => book.mutate({ enquiryId, slotId: s.id })}
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-kampmax-border bg-white p-3 text-left hover:bg-kampmax-muted/40 disabled:opacity-50"
            >
              <span>
                <span className="block text-sm font-semibold text-kampmax-text">{describeWhen(s.startsAt)}</span>
                <span className="text-xs text-kampmax-text-secondary">{spotsText(s.spotsLeft)}</span>
              </span>
              <span className="text-sm font-bold text-kampmax-blue">{book.isPending && book.variables?.slotId === s.id ? "Booking..." : "Book"}</span>
            </button>
          </li>
        ))}
      </ul>
      {book.isError && (
        <p role="alert" className="text-sm text-red-700">
          {describeHousingError(book.error)}
        </p>
      )}
    </Section>
  );
}
