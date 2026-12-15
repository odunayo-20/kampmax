// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  performance: { data: undefined as object | undefined, isPending: false, isError: false, refetch: vi.fn() },
  quote: { data: undefined as object | undefined },
  start: { mutateAsync: vi.fn(), isPending: false },
  verify: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("@/hooks/use-accommodation", () => ({
  useAccommodationPerformance: () => h.performance,
  useAccommodationBoostQuote: () => h.quote,
  useStartAccommodationBoost: () => h.start,
  useVerifyAccommodationBoost: () => h.verify,
}));

import { AgentListingPerformance } from "../AgentListingPerformance";

const days = Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, views: i === 13 ? 8 : 0 }));
const performance = (over: object = {}) => ({
  listingId: "l1",
  title: "Room",
  views: { total: 40, last7: 8, before7: 3, days },
  saves: { total: 6, last7: 2 },
  enquiries: { total: 3, last14: 1, waitingForReply: 0 },
  askRate: 7.5,
  rent: { yours: 130000, areaMedian: 100000, sample: 5, percentVsArea: 30 },
  viewingTimesOffered: true,
  promoted: { running: false, endsAt: null },
  tips: [{ id: "photos", text: "Add more photos." }],
  ...over,
});
const quote = (over: object = {}) => ({ enabled: true, price: 2000, currency: "NGN", days: 7, placesLeft: 2, blocker: null, message: null, endsAt: null, ...over });

beforeEach(() => {
  h.performance.data = performance();
  h.quote.data = quote();
  h.start.mutateAsync.mockReset();
  h.verify.mutateAsync.mockReset();
  window.history.replaceState(null, "", "/agent/listings?open=l1");
});
afterEach(cleanup);

describe("how a listing is doing", () => {
  it("shows the week, the totals, the rent against the area and the tips", () => {
    render(<AgentListingPerformance listingId="l1" />);
    expect(screen.getByText(/8 page opens in the last 7 days\. 5 more than the week before\./)).toBeTruthy();
    expect(screen.getByText("Saved")).toBeTruthy();
    expect(screen.getByText("7.5 enquiries for every 100 page opens")).toBeTruthy();
    expect(screen.getByText(/30% above similar places near this campus/)).toBeTruthy();
    expect(screen.getByText("Add more photos.")).toBeTruthy();
  });

  it("offers promotion with its price and the places left", () => {
    render(<AgentListingPerformance listingId="l1" />);
    expect(screen.getByText("₦2,000 for 7 days")).toBeTruthy();
    expect(screen.getByText("2 promoted places left near this campus.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Promote for ₦2,000" })).toBeTruthy();
  });

  it("says why promotion is not possible instead of offering it", () => {
    h.quote.data = quote({ blocker: "FULL", message: "All promoted places near this campus are taken right now. Try again when one ends." });
    render(<AgentListingPerformance listingId="l1" />);
    expect(screen.getByText(/All promoted places near this campus are taken/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Promote/ })).toBeNull();
  });

  it("hides the promotion section while the team has it switched off, and shows the end date while running", () => {
    h.quote.data = quote({ enabled: false });
    const { unmount } = render(<AgentListingPerformance listingId="l1" />);
    expect(screen.queryByText("Get seen first")).toBeNull();
    unmount();
    h.quote.data = quote({ enabled: false, endsAt: "2026-12-22T10:00:00Z", blocker: "ALREADY" });
    render(<AgentListingPerformance listingId="l1" />);
    expect(screen.getByText("Promoted until 22 December 2026")).toBeTruthy();
  });

  it("a free promotion starts at once and says so", async () => {
    h.quote.data = quote({ price: 0 });
    h.start.mutateAsync.mockResolvedValue({ boost: { id: "b", status: "ACTIVE", amount: 0, endsAt: "2026-12-22T10:00:00Z", failureReason: null } });
    render(<AgentListingPerformance listingId="l1" />);
    fireEvent.click(screen.getByRole("button", { name: "Promote this listing" }));
    fireEvent.click(screen.getByRole("button", { name: "Promote now" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Promoted until 22 December 2026."));
  });

  it("asks the server when Paystack sends the agent back, and never trusts the address", async () => {
    window.history.replaceState(null, "", "/agent/listings?open=l1&reference=ACB-123&trxref=ACB-123");
    h.verify.mutateAsync.mockResolvedValue({ id: "b", status: "PENDING", amount: 2000, endsAt: null, failureReason: null });
    render(<AgentListingPerformance listingId="l1" />);
    await waitFor(() => expect(h.verify.mutateAsync).toHaveBeenCalledWith("ACB-123"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/not received the payment yet/));
    expect(window.location.search).toBe("?open=l1");
  });

  it("ignores a reference that is not a promotion payment", () => {
    window.history.replaceState(null, "", "/agent/listings?open=l1&reference=ACC-9");
    render(<AgentListingPerformance listingId="l1" />);
    expect(h.verify.mutateAsync).not.toHaveBeenCalled();
  });
});
