// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  auth: { status: "authenticated" },
  mine: { data: null as object | null, isPending: false, isError: false },
  list: { data: { items: [] as object[] }, isPending: false, isError: false },
  send: { mutateAsync: vi.fn(), isPending: false },
  report: { mutateAsync: vi.fn(), isPending: false },
  enabled: [] as boolean[],
}));

vi.mock("next/navigation", () => ({ useSearchParams: () => ({ get: () => null }) }));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => h.auth }));
vi.mock("@/hooks/use-roommates", () => ({
  useMyRoommateCard: () => h.mine,
  useRoommates: (_l: unknown, enabled: boolean) => {
    h.enabled.push(enabled);
    return h.list;
  },
  useRoommateActions: () => ({ send: h.send, report: h.report }),
}));

import { RoommateFinder } from "../RoommateFinder";

afterEach(cleanup);
beforeEach(() => {
  h.auth = { status: "authenticated" };
  h.mine.data = null;
  h.enabled.length = 0;
  h.send.mutateAsync.mockReset().mockResolvedValue({});
  h.report.mutateAsync.mockReset().mockResolvedValue({});
});

const myCard = { id: "mine", status: "OPEN", pendingRequests: 2 };
const person = { id: "p1", name: "Ada O.", listingId: null, listingTitle: null, maxRent: 200000, moveInBy: null, sleep: "EARLY", tidiness: "TIDY", visitors: "FEW", smoking: "NO", about: "Quiet student", score: 90, match: "Strong match", myRequest: null };

describe("roommate finder", () => {
  it("asks for my own card first and does not look for people", () => {
    render(<RoommateFinder />);
    expect(screen.getByRole("link", { name: "Make my card" })).toBeTruthy();
    expect(h.enabled.every((on) => on === false)).toBe(true);
  });

  it("lists people with how well they fit, and the requests waiting", () => {
    h.mine.data = myCard;
    h.list.data = { items: [person] };
    render(<RoommateFinder />);
    expect(screen.getByText("Strong match · 90%")).toBeTruthy();
    expect(screen.getByText("Early to bed · Keeps it tidy · Few visitors · No smoking")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Requests (2)" })).toBeTruthy();
  });

  it("refuses a hello with a phone number and sends a good one", async () => {
    h.mine.data = myCard;
    h.list.data = { items: [person] };
    render(<RoommateFinder />);
    fireEvent.click(screen.getByRole("button", { name: "Say hello" }));
    const box = screen.getByLabelText("Your message");
    fireEvent.change(box, { target: { value: "Hi, call me on 08012345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/Keep phone numbers/)).toBeTruthy();
    expect(h.send.mutateAsync).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: "Hi, I am in 300 level and need a roommate" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(h.send.mutateAsync).toHaveBeenCalledWith({ postId: "p1", message: "Hi, I am in 300 level and need a roommate" }));
  });

  it("shows what I already asked instead of a second button", () => {
    h.mine.data = myCard;
    h.list.data = { items: [{ ...person, myRequest: "PENDING" }] };
    render(<RoommateFinder />);
    expect(screen.queryByRole("button", { name: "Say hello" })).toBeNull();
    expect(screen.getByText(/Waiting for an answer/)).toBeTruthy();
  });
  it("reports a card with the reason and a note, then thanks the person", async () => {
    h.mine.data = myCard;
    h.list.data = { items: [person] };
    render(<RoommateFinder />);
    fireEvent.click(screen.getByRole("button", { name: "Report this card" }));
    fireEvent.click(screen.getByLabelText("Asks for money"));
    fireEvent.change(screen.getByLabelText(/Tell us more/), { target: { value: "wants a deposit first" } });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    await waitFor(() => expect(h.report.mutateAsync).toHaveBeenCalledWith({ postId: "p1", reason: "SCAM", description: "wants a deposit first" }));
    expect((await screen.findByRole("status")).textContent).toMatch(/team will look at this card/);
  });

  it("shows the server's reason when a report is refused", async () => {
    h.mine.data = myCard;
    h.list.data = { items: [person] };
    h.report.mutateAsync.mockRejectedValue({ status: 409, message: "You have already reported this card. We are looking into it." });
    render(<RoommateFinder />);
    fireEvent.click(screen.getByRole("button", { name: "Report this card" }));
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/already reported/);
  });
});
