// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  admin: { role: "ADMIN", permissions: ["orders.manage"] } as { role: string; permissions: string[] },
  approve: { mutateAsync: vi.fn().mockResolvedValue({}), mutate: vi.fn(), isPending: false, isError: false, error: null },
  rows: [] as unknown[],
}));

vi.mock("@/lib/admin/admin-auth-context", () => ({ useAdminSession: () => ({ admin: h.admin }) }));
vi.mock("@/hooks/admin/use-admin-delivery", () => ({
  useAdminSplits: () => ({ data: h.rows, isPending: false, isError: false, refetch: vi.fn() }),
  useDeliveryChange: () => h.approve,
}));

import { SplitsPanel } from "../SplitsPanel";

afterEach(cleanup);

const request = (over = {}) => ({
  id: "s1",
  orderId: "o1",
  orderNumber: "KMP-1001",
  storeName: "Ada Stores",
  deliveryId: "d1",
  requestedByType: "vendor",
  reason: "items_ready_at_different_times",
  note: "The shoes are not in yet",
  plan: { shipments: [{ orderItemIds: ["a"] }, { orderItemIds: ["b", "c"] }] },
  status: "REQUESTED",
  bearer: "vendor",
  extraFeeKobo: 0,
  studentApproval: "NOT_REQUIRED",
  decisionNote: null,
  createdAt: new Date().toISOString(),
  ...over,
});

describe("split requests", () => {
  it("shows the request in words and asks the buyer only when the buyer is charged", async () => {
    h.rows = [request()];
    render(<SplitsPanel />);
    fireEvent.click(screen.getByText("KMP-1001"));
    expect(screen.getByText(/wants to send this in 2 parts/)).toBeTruthy();
    expect(screen.getByText(/Part 2: 2 items/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Who pays for the extra shipment"), { target: { value: "student" } });
    fireEvent.change(screen.getByLabelText("Extra delivery charge (₦)"), { target: { value: "500" } });
    expect(screen.getByText(/asked to accept ₦500/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve and ask the buyer" }));
    await waitFor(() => expect(h.approve.mutateAsync).toHaveBeenCalledWith({ bearer: "student", extraFeeKobo: 50000, note: undefined }));
  });

  it("refuses an amount that is not naira without calling the server", () => {
    h.rows = [request()];
    h.approve.mutateAsync.mockClear();
    render(<SplitsPanel />);
    fireEvent.click(screen.getByText("KMP-1001"));
    fireEvent.change(screen.getByLabelText("Extra delivery charge (₦)"), { target: { value: "five" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("alert").textContent).toMatch(/in naira/);
    expect(h.approve.mutateAsync).not.toHaveBeenCalled();
  });

  it("gives a view-only role no decision buttons", () => {
    h.rows = [request()];
    h.admin = { role: "ADMIN", permissions: ["orders.read"] };
    render(<SplitsPanel />);
    fireEvent.click(screen.getByText("KMP-1001"));
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
  });
});
