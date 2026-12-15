// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  admin: { role: "ADMIN", permissions: ["accommodation.listings.moderate"] } as object | null,
  list: { data: undefined as object | undefined, isPending: false, isError: false, refetch: vi.fn() },
  resolve: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("@/lib/admin/admin-auth-context", () => ({ useAdminSession: () => ({ admin: h.admin }) }));
vi.mock("@/hooks/admin/use-admin-accommodation", () => ({
  useAdminRoommateReports: () => h.list,
  useResolveRoommateReport: () => h.resolve,
}));

import Page from "../roommate-reports/page";

afterEach(cleanup);
beforeEach(() => {
  h.resolve.mutateAsync.mockReset().mockResolvedValue({ removed: true });
  h.list.data = {
    items: [
      {
        id: "r1",
        postId: "p1",
        reason: "SCAM",
        description: "wants a deposit",
        status: "OPEN",
        card: { name: "Ada O.", about: "Pay me first", campus: "UNILAG", status: "OPEN", removed: false },
        openReportsOnCard: 2,
        reporterName: "Tolu B.",
        reviewedAt: null,
        resolution: null,
        createdAt: new Date().toISOString(),
      },
    ],
    page: 1,
    pageSize: 15,
    total: 1,
    totalPages: 1,
  };
});

describe("roommate reports", () => {
  it("shows the report beside the card as it reads now", () => {
    render(<Page />);
    expect(screen.getByText("Scam or asking for money")).toBeTruthy();
    expect(screen.getByText("Pay me first")).toBeTruthy();
    expect(screen.getByText(/2 open reports on this card/)).toBeTruthy();
  });

  it("removes the card with a note", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));
    const save = screen.getByRole("button", { name: "Remove the card" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Why the card is removed/), { target: { value: "Asks for a deposit" } });
    fireEvent.click(save);
    await waitFor(() =>
      expect(h.resolve.mutateAsync).toHaveBeenCalledWith({ id: "r1", input: { decision: "RESOLVED", resolution: "Asks for a deposit", takeDown: true } })
    );
  });

  it("dismissing never asks for the card to be removed", async () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    fireEvent.change(screen.getByLabelText(/nothing to act on/), { target: { value: "Looks fine to me" } });
    fireEvent.click(screen.getByRole("button", { name: "Dismiss the report" }));
    await waitFor(() =>
      expect(h.resolve.mutateAsync).toHaveBeenCalledWith({ id: "r1", input: { decision: "DISMISSED", resolution: "Looks fine to me", takeDown: false } })
    );
  });

  it("offers no buttons to someone who cannot moderate", () => {
    h.admin = null;
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Remove card" })).toBeNull();
  });
});
