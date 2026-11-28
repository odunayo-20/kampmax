import { describe, expect, it } from "vitest";
import { defaultOrderFilter, earningsLabel, orderChangeError, ordersEmpty, quickStep, toHandle } from "../vendor-orders-view";

const counts = (over = {}) => ({ all: 9, needsAction: 0, pending: 0, accepted: 2, processing: 1, shipped: 3, delivered: 3, cancelled: 0, ...over }) as never;

describe("seller order list rules (the mobile app's)", () => {
  it("counts what is left to handle and opens where it matters", () => {
    expect(toHandle(counts())).toEqual({ total: 3, filter: "accepted" });
    expect(defaultOrderFilter(counts())).toBe("all");
    expect(defaultOrderFilter(counts({ pending: 1 }))).toBe("pending");
  });

  it("offers only the no-question steps from a row", () => {
    expect(quickStep({ fulfillmentStatus: "pending", paymentStatus: "paid" })?.label).toBe("Accept order");
    expect(quickStep({ fulfillmentStatus: "shipped", paymentStatus: "paid" })).toBeNull();
    expect(quickStep({ fulfillmentStatus: "pending", paymentStatus: "pending" })).toBeNull();
  });

  it("says what to do on an empty list", () => {
    expect(ordersEmpty("all", "").title).toBe("No orders yet");
    expect(ordersEmpty("processing", "").title).toBe("No preparing orders");
    expect(ordersEmpty("all", "KMX").text).toMatch(/order number/);
  });
});

describe("one order's page (the mobile app's words)", () => {
  it("names the earnings for the state and explains a failed change", () => {
    expect(earningsLabel("processing")).toBe("You receive when delivered");
    expect(earningsLabel("cancelled")).toBe("You would have received");
    expect(orderChangeError(new Error("boom"))).toMatch(/couldn't confirm/);
    expect(orderChangeError(Object.assign(new Error("Order already shipped"), { status: 409 }))).toBe("Order already shipped");
    expect(orderChangeError(Object.assign(new Error(""), { status: 404 }))).toBe("This order is no longer available.");
  });
});
