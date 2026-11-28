import { describe, expect, it } from "vitest";
import { defaultOrderTab, emptyListText, orderTab } from "../buyer-orders";

describe("the two order tabs (the mobile app's)", () => {
  it("splits moving orders from finished ones and opens where it matters", () => {
    expect(orderTab("out_for_delivery")).toBe("active");
    expect(orderTab("cancelled")).toBe("past");
    expect(defaultOrderTab(["delivered", "preparing"])).toBe("active");
    expect(defaultOrderTab(["delivered"])).toBe("past");
    expect(emptyListText("active", false, false)).toBe("Nothing is on its way right now.");
    expect(emptyListText("past", true, true)).toMatch(/Load older orders/);
  });
});
