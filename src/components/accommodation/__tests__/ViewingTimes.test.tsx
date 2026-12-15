// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({
  slots: { data: [] as object[] },
  mine: { data: [] as object[], isPending: false },
  book: { mutate: vi.fn(), isPending: false, isError: false, error: null, variables: undefined as undefined | { slotId: string } },
  offer: { mutateAsync: vi.fn(), isPending: false },
  withdraw: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("@/hooks/use-accommodation", () => ({
  useAccommodationViewingSlots: () => h.slots,
  useBookAccommodationViewing: () => h.book,
  useMyAccommodationViewingTimes: () => h.mine,
  useOfferAccommodationViewingTime: () => h.offer,
  useWithdrawAccommodationViewingTime: () => h.withdraw,
}));

import { AgentViewingTimes } from "../AgentViewingTimes";
import { ViewingTimes } from "../ViewingTimes";

afterEach(cleanup);
beforeEach(() => {
  h.book.mutate.mockReset();
  h.offer.mutateAsync.mockReset().mockResolvedValue([]);
  h.withdraw.mutateAsync.mockReset().mockResolvedValue(undefined);
});

const soon = new Date(Date.now() + 3 * 86_400_000);
const local = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

describe("viewing times a student can book", () => {
  it("shows nothing when the agent offers no times", () => {
    h.slots.data = [];
    const { container } = render(<ViewingTimes listingId="l1" enquiryId="e1" />);
    expect(container.textContent).toBe("");
  });

  it("books the tapped time against the enquiry", () => {
    h.slots.data = [{ id: "s1", startsAt: soon.toISOString(), spotsLeft: 2 }];
    render(<ViewingTimes listingId="l1" enquiryId="e1" />);
    expect(screen.getByText("2 places left")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Book / }));
    expect(h.book.mutate).toHaveBeenCalledWith({ enquiryId: "e1", slotId: "s1" });
  });
});

describe("viewing times an agent offers", () => {
  it("lists each time with how many are booked", () => {
    h.mine.data = [{ id: "s1", startsAt: soon.toISOString(), capacity: 3, booked: 2 }];
    render(<AgentViewingTimes listingId="l1" />);
    expect(screen.getByText("2 of 3 booked")).toBeTruthy();
  });

  it("offers a new time with its capacity, and refuses one that is too soon", async () => {
    h.mine.data = [];
    render(<AgentViewingTimes listingId="l1" />);
    fireEvent.click(screen.getByRole("button", { name: "Offer a time" }));
    fireEvent.click(screen.getByRole("radio", { name: "3 people" }));
    const input = screen.getByLabelText("Date and time");
    fireEvent.change(input, { target: { value: local(new Date(Date.now() + 60_000)) } });
    // The browser's own min/max check would stop this click first, so submit the form directly.
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(await screen.findByText(/at least an hour/)).toBeTruthy();
    expect(h.offer.mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: local(soon) } });
    fireEvent.click(screen.getByRole("button", { name: "Offer this time" }));
    await vi.waitFor(() => expect(h.offer.mutateAsync).toHaveBeenCalledTimes(1));
    expect(h.offer.mutateAsync.mock.calls[0][0]).toMatchObject({ listingId: "l1", capacity: 3 });
  });
});
