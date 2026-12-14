// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({
  answerFee: vi.fn().mockResolvedValue(undefined),
  answerSplit: vi.fn().mockResolvedValue(undefined),
  fetchOrderShipments: vi.fn(),
  fetchOrderSplits: vi.fn().mockResolvedValue([]),
  moveShipment: vi.fn().mockResolvedValue(undefined),
  requestSplit: vi.fn().mockResolvedValue(undefined),
  cancelSplit: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/services/deliveries", () => api);

import { ShipmentsCard } from "../ShipmentsCard";
import { SellerShipmentsPanel } from "@/components/vendor-orders/SellerShipmentsPanel";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);

const ship = (over = {}) => ({
  id: "d1",
  sequence: 1,
  method: "vendor_managed" as const,
  status: "PENDING" as const,
  feeKobo: 150000,
  failureReason: null,
  items: [
    { id: "i1", name: "Shoes", quantity: 1 },
    { id: "i2", name: "Bag", quantity: 2 },
  ],
  actions: ["PREPARING" as const],
  ...over,
});

describe("buyer ShipmentsCard", () => {
  const data = (over = {}) => ({
    shipments: [ship()],
    distances: { d1: { deliveryId: "d1", orderId: "o1", distanceKm: 3.2, distanceEstimated: true, pendingApproval: null } },
    feeApproval: null,
    split: undefined,
    isPending: false,
    ...over,
  });

  it("shows the fee and an estimated distance", () => {
    render(wrap(<ShipmentsCard orderId="o1" data={data()} />));
    expect(screen.getByText(/Delivery fee ₦1,500/)).toBeTruthy();
    expect(screen.getByText(/estimated/)).toBeTruthy();
  });

  it("shows nothing for an order with no shipments", () => {
    const { container } = render(wrap(<ShipmentsCard orderId="o1" data={data({ shipments: [] })} />));
    expect(container.textContent).toBe("");
  });

  it("sends the buyer's answer to a fee rise", async () => {
    const feeApproval = { quoteId: "q1", currentFeeKobo: 150000, newFeeKobo: 200000 };
    render(wrap(<ShipmentsCard orderId="o1" data={data({ feeApproval })} />));
    fireEvent.click(screen.getByText("Approve new fee"));
    await waitFor(() => expect(api.answerFee).toHaveBeenCalledWith("q1", true));
  });

  it("shows the server's reason when an answer is refused", async () => {
    api.answerSplit.mockRejectedValueOnce(new Error("This request is no longer open."));
    const split = { id: "s1", status: "APPROVED", studentApproval: "REQUIRED", extraFeeKobo: 50000, reason: "x", note: null };
    render(wrap(<ShipmentsCard orderId="o1" data={data({ split })} />));
    fireEvent.click(screen.getByText("Keep it as one delivery"));
    expect((await screen.findByRole("alert")).textContent).toContain("no longer open");
    expect(api.answerSplit).toHaveBeenCalledWith("s1", false);
  });
});

describe("SellerShipmentsPanel", () => {
  it("moves one part of a split order on, and asks for a reason when a delivery fails", async () => {
    api.fetchOrderShipments.mockResolvedValue([
      ship({ id: "d1", sequence: 1, status: "READY", actions: ["IN_TRANSIT", "FAILED"] }),
      ship({ id: "d2", sequence: 2, items: [{ id: "i2", name: "Bag", quantity: 2 }] }),
    ]);
    render(wrap(<SellerShipmentsPanel orderId="o1" paid />));
    fireEvent.click(await screen.findByRole("button", { name: "Send it out" }));
    await waitFor(() => expect(api.moveShipment).toHaveBeenCalledWith("d1", "IN_TRANSIT", {}));
    fireEvent.click(screen.getByRole("button", { name: "Delivery failed" }));
    const confirm = screen.getByRole("button", { name: /Confirm: it failed/ }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Why did it fail?"), { target: { value: "WRONG_ADDRESS" } });
    fireEvent.click(confirm);
    await waitFor(() => expect(api.moveShipment).toHaveBeenCalledWith("d1", "FAILED", { reason: "WRONG_ADDRESS" }));
  });

  it("asks to send in two parts with a plan", async () => {
    api.fetchOrderShipments.mockResolvedValue([ship()]);
    render(wrap(<SellerShipmentsPanel orderId="o1" paid />));
    fireEvent.click(await screen.findByText("Send in two parts"));
    fireEvent.change(screen.getByLabelText("Why send it in two parts?"), { target: { value: "seller_capacity" } });
    fireEvent.click(screen.getByLabelText(/2 × Bag/));
    fireEvent.click(screen.getByText("Send request"));
    await waitFor(() =>
      expect(api.requestSplit).toHaveBeenCalledWith("d1", {
        reason: "seller_capacity",
        note: undefined,
        plan: { shipments: [{ orderItemIds: ["i1"] }, { orderItemIds: ["i2"] }] },
      })
    );
  });

  it("shows nothing before the order is paid", () => {
    const { container } = render(wrap(<SellerShipmentsPanel orderId="o1" paid={false} />));
    expect(container.textContent).toBe("");
  });
});
